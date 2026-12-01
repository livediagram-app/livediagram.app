# Path tool

Status: specified

The **Pen** (the Path tool) is a vector pen in the manner of Figma's and Illustrator's: click to
place corner points, drag to pull out curves, and edit every point and handle afterwards. It is
built apart from the Shape Pen ([Two pens instead of a pen and a mode](../008-canvas/two-pens.md)),
whose icon it wears.

## Why

Markers draw by hand ([Drawing tools](drawing-tools.md)) and shapes are fixed forms. Between them
sits the deliberate line: a clean curve, a custom outline traced over a sketch, the contour of a
mark. The polygon tool ([Multi-point line / polygon tool](../008-canvas/polygon-tool.md)) places
straight segments only and cannot be reshaped; the Pen places true Bézier curves and keeps them
editable.

## Where it lives

- **A logo page's Draw**, first among its **Pens** ([Logo pages](../007-editor/logo-pages.md) "The
  Logo palette"), labelled **Pen**, with the Shape Pen's own palette icon. It puts itself down after
  one path, as the palette's other tools do.
- A path element anywhere (paste, a page that stops being a logo page) renders, selects, moves,
  styles and edits like any element.

## The path element

A path is a new element type, `path`: an ordered list of **nodes** (anchor points), each with an
optional incoming and outgoing **handle**, and a `closed` flag. Freehand strokes keep their own type:
their points carry no handles and are not edited point by point (Edit Points tidies one into a path
first, "Freehand strokes" below).

- Nodes and handles are stored normalised to the element's box, like freehand points, so resizing
  scales the whole path, handles included. Rotation, lock, layers, opacity, links, comments and the
  rest of the boxed-element fields apply as to any boxed element.
- Each node has a **handle mode**:
  - **Corner**: no handles, or handles that move independently (a cusp).
  - **Mirrored**: both handles on one line, equal length (a smooth point).
  - **Aligned**: both handles on one line, lengths independent.
- A segment between two nodes is a cubic Bézier through their facing handles; with neither handle
  it is a straight line.
- At least **two nodes**; a closed path at least **three** or two with a handle. Anything less is
  never committed.
- The box always wraps the drawn curve (its extremes, not just its nodes and handles), so selection,
  hit-testing, snapping and export bounds match what is seen.

## Drawing

With the Path tool in hand:

- **Click** places a **corner** node.
- **Press and drag** places a **mirrored** node: the drag pulls out its outgoing handle and the
  incoming one mirrors it.
- **Alt (Option) while dragging** breaks the mirror: only the outgoing handle follows, the node
  becomes a corner with independent handles.
- **Shift** constrains the new segment's direction, and a dragged handle's angle, to 45° steps
  from the previous node.
- **Space held while dragging** moves the node being placed instead of its handle; releasing
  Space resumes the handle.
- A **rubber-band preview** runs from the last node to the pointer, curved by the last node's
  outgoing handle, in the style the path will land with.
- **Clicking the last node again** removes its outgoing handle, so the next segment leaves it as a
  straight line (a cusp).
- **Closing:** with at least two nodes, the pointer over the **first node** (within 8 screen px)
  shows a closing ring; a click closes the path, a drag closes it and shapes the closing segment's
  handle.
- **Backspace / Delete** removes the last placed node and keeps drawing; with none left, it cancels.
- **Undo while drawing** (Ctrl+Z / Cmd+Z, or the Undo button) steps back **one node at a time**
  on the path being drawn: it removes the last placed node (with its handles) and keeps drawing,
  and with none left it cancels the path, never touching the board's history. **Redo** (Ctrl+Shift+Z
  / Cmd+Shift+Z, Ctrl+Y, or the Redo button) puts back the nodes undone this way, in order, until a
  new node is placed. Once the path is committed, undo and redo work on the board as usual (the
  committed path is one step).
- **Finishing an open path:** **Enter**, **Escape**, **double-click**, or picking another tool
  commits it (two nodes or more). **Escape** with fewer than two nodes cancels; a further Escape
  puts the tool down.
  The double-click is the tool's wherever it lands: over an element it never opens that element's text
  editor, picker or menu (the canvas takes it ahead of the element, as for the
  [Polygon tool](../008-canvas/polygon-tool.md)).
- **A field or a dialog keeps its keys.** While a path is being drawn, these keys (Backspace, Delete, Enter, Escape,
  undo and redo) act on it only from the board: typed into a text field, or pressed with a dialog open (one opened
  from the toolbar mid-path, such as Search or Share), they are that field's or dialog's, and the path waits.
- **Continuing a path:** with the tool in hand, the pointer over an **end node of an open path**
  shows a continue ring; a click resumes drawing from that end, appending to that same element.
  Clicking the other end node of the path being continued closes it.
- A committed path is **selected**, so it can be edited at once (Edit Points, Enter).
- **Onto the guides:** on a logo page with Show Guides on, a click lands on a shown guide within
  reach ([Logo pages](../007-editor/logo-pages.md) "Construction guides").
- Every committed path, continuation or close is **one undo step**.

## Editing

A path is edited in its own **edit mode**, as in Figma, and is a **full pen tool**: every node,
corner and handle can be adjusted, by mouse, pen, finger and keyboard.

- **Enter** by double-clicking (double-tapping) a path with Select, pressing **Enter** with one
  path selected, or pressing **Edit Points** in a selected path's selection toolbar. A path just
  finished with the Path tool can be edited at once the same ways.
  **Leave** with **Escape**, **Enter**, or a click outside the path. The rest of the canvas stays
  visible and inert.
- Edit mode shows every node; the handles of selected nodes and of their neighbours' facing sides.
  Corner nodes draw as squares, smooth ones (mirrored or aligned) as circles, so the kind of every
  node reads at a glance.
- **The edit overlay is always on top:** nodes, handles, their lines and the edit toolbar draw
  above the path itself and above every other element on the board, whatever the path's place in
  the stacking order, its layer or its fill, so no node or handle is ever hidden or unreachable.
- **An edit toolbar** floats above the path while in edit mode, with the selected nodes' **node
  type** as a three-way choice (**Corner**, **Mirrored**, **Aligned**, showing the shared type or
  none), **Delete Point**, **Close Path** / **Open Path** (opening cuts the path at the selected
  node), and **Done**. Delete point, Close path and Done also have keys (Backspace / Delete,
  J, Escape); the node type is also toggled by Alt-click and double-click (below). It is how a finger, which has no Alt or
  keyboard, reaches everything; long-pressing a node selects it and brings the toolbar near it.
- **Setting the node type** from the toolbar converts the selected nodes: **Corner** removes their
  handles; **Mirrored** gives each mirrored handles (their own, averaged in angle and length, or
  auto ones following the neighbours when they had none); **Aligned** keeps each handle's length
  and lines them up.
- **Selecting nodes:** click a node; **Shift-click** adds or removes; drag on empty space inside
  edit mode draws a box that selects the nodes inside it (Shift adds). Escape with nodes selected
  first clears them, then leaves.
- **Moving:** drag selected nodes (their handles move with them); arrow keys nudge by 1 px,
  Shift + arrow by 10 px. Shift while dragging constrains to horizontal, vertical or 45°.
- **Handles:** drag a handle to reshape; its partner follows the node's mode (mirrored keeps angle
  and length, aligned keeps the angle). **Alt-drag** a handle breaks the pair (the node becomes a
  corner with independent handles).
- **Corner ↔ smooth:** double-click a node, or **Alt-click** it, toggles it: a smooth node loses
  its handles and becomes a corner; a corner gains mirrored handles that follow its neighbours
  (a third of the way to each, along the line between them).
- **Adding a node:** click on a segment. The node lands at that point on the curve and the curve's
  shape is kept exactly (the segment is split there, de Casteljau).
- **Bending a segment:** drag a segment itself (not near a node) to bend it through the pointer;
  both of its handles adjust. A straight segment gains handles as it bends.
- **Deleting nodes:** **Backspace / Delete** removes the selected nodes and joins their neighbours;
  a path left with fewer nodes than it needs is deleted.
- **Closing an open path:** select both of its end nodes and press **J**, or press **Close Path**
  (with no node selected it joins the two ends). **Opening a closed path:** select a node and press
  **Open Path**; the path is cut there and that node becomes both ends. Deleting nodes from a closed
  path keeps it closed.
- **Editing while drawing:** with the Path tool in hand, the path being drawn is editable too, as
  in Figma: **Ctrl (Cmd on a Mac) held** turns the pointer into the edit pointer for as long as it
  is held, so a node or handle already placed can be dragged; **Alt-click** a placed node converts
  it; **dragging a placed node** (not the first, which closes) moves it. Releasing the key resumes
  drawing from the last node.
- **Cursors in edit mode** say what a press will do, and **never show a text cursor** (the
  path's label, the canvas and the overlays underneath never lend theirs, and no drag in edit mode
  selects text): the **arrow** over empty space and the path's fill; **move** over a node or a
  handle; a **pen with a plus** over a segment (a click adds a node there, a drag bends it). While
  drawing, the Path tool's pen cursor, with a **closing ring** over the first node and a **continue
  ring** over an open path's end.
- **Touch:** drag a node or handle with a finger or pen as with a mouse; double-tap a node toggles
  corner and smooth; every hit target is at least 24 x 24 px on screen, and a finger's target is
  the nearest node or handle within 16 screen px.
- **Snapping:** a node dragged within 8 screen px of another node of the same path, or of its own
  original position on either axis, snaps and shows a guide.
- Every edit gesture (a drag, a toggle, an add, a delete) is **one undo step**; the whole edit mode
  session is several.
- **Snapping to the page:** on a logo page showing its guides, a dragged node that snaps to no node
  snaps to the guides as a Pen click does (an unrotated path).

### Combined paths

A path of several contours (a [Logo page](../007-editor/logo-pages.md) Combine result, or a merged
mirrored stroke) is edited **one contour at a time**, with every tool above.

- **Entering** by double-click picks the contour whose outline is nearest the pointer; Enter and
  Edit Points pick the one nearest the last press on the path, else the first.
- The other contours show as a thin dashed outline. **Switching:** a press on another contour's
  outline or inside it edits that one instead; the edit toolbar's **Shape 2 of 3** button (**2/3** on a phone) steps to
  the next. Escape, Enter, Done or a click off the path leave as for any path.
- A dragged node also snaps to the other contours' nodes.
- Closing and opening apply to the whole path, so a path of several contours offers neither.
- Deleting a contour's nodes until it has fewer than it needs removes that contour and leaves edit
  mode; the last one left takes the path with it. One contour left makes it a plain path again.
- **Simplify** (on the edit toolbar for a contour of 12 or more plain corners, as Combine and Tidy
  make them): keeps the corners whose turn is sharp, keeps only the points the outline needs
  between them and gives those smooth (aligned) handles, so no part of the outline moves more than
  half a pixel. One undo step; "This path is already as simple as it gets." when nothing would go.
- Every edit is one undo step and reaches collaborators like any element change.

### Freehand strokes

A pencil or marker stroke has samples, not points. Its selection toolbar offers **Edit Points**
too: it runs [Tidy](../007-editor/logo-pages.md) on the stroke (one undo step), opens the
resulting path's edit mode and says "Drawing tidied into a path so its points can be edited." A stroke
Tidy cannot take (a highlighter, a rotated stroke) offers no Edit Points.

## Style

- A path lands as plain ink: an **Ink** outline stored by name, at the default border width, **no
  fill**, so it looks the same to every collaborator and in both appearances.
- The **Quick Style bar** styles it as it does a shape: **Stroke**, **Fill** (shown
  for a closed path only), **Width** and **Line**. A restyle is remembered for the
  next path in the style memory, under its own kind (`path`).
- Markers never colour it.

## Selecting and erasing

- A path is picked **by its drawn line** (6 screen px either side, like a marker stroke), and a
  filled path by its fill too; clicks elsewhere in its box pass through.
- The eraser removes a path whole ([Eraser panel](../008-canvas/eraser-panel.md)).
- A combined path ([Logo pages](../007-editor/logo-pages.md) "Combine") draws every contour,
  even-odd, and is picked by its filled band, not its holes.

## Export, sharing and import

- Paths render in the SVG and PNG exports and in thumbnails exactly as on the canvas.
- Real-time collaboration, history, copy and paste, duplication and the design format carry
  paths like every element.
- Import never creates paths.

## Accessibility

- The palette tile is named **Pen**. While drawing, a polite live message says "Path started",
  "3 points", "Path closed", "Path finished".
- A path's accessible name is "Path, N points" (closed: "Closed path, N points").
- Edit mode is reachable from the keyboard (Enter), nodes move with the arrow keys, Escape leaves.
- Nodes and handles have at least 24 × 24 px hit targets on screen.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

| Event                       | Action    | Type                   |
| --------------------------- | --------- | ---------------------- |
| A path committed            | `Added`   | `Element` · `Path`     |
| A path edited in edit mode  | `Changed` | `Element` · `PathEdit` |
| A path closed while editing | `Changed` | `Element` · `PathJoin` |

## Non-goals

- Text on a path; stroke caps, joins, arrowheads and variable width on paths.
- Pressure, and a pen-pressure-aware Pen.
- Partial erasing of paths.
