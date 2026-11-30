# The Size category

A category in the element context menu holding the three controls that all
answer **"how big is this?"**: the exact width and height, the aspect-ratio
lock, and the reset-to-default-proportion action.

## Why a category

The three were scattered. The **lock** lived at the bottom of the old Layer section, under the
opacity slider, next to send-to-back, filed by "it is a property of the
element" rather than by what it does. The **reset** lived in Shape, which meant
it only appeared for morphable kinds, so an image or a room could be locked
but never un-warped. And there was no way to state a size at all: every
dimension came from a drag handle.

## Typing an exact size

Two number boxes, width and height, in **canvas pixels at 100% zoom**.

That is the only unit the model has. A floorplan drawn at "10px per cm" is the
author's own scale, and inventing a units system to record it would be a far
bigger feature than a number box, one that would have to touch export, the
grid, the ruler that does not exist yet, and every element that stores a size.
Pixels are honest about what they are, and they are enough to draw to scale.

Behaviour:

- **Anchored top-left**, not centred. Typing a width is a layout act: the edge
  you are aligned to should stay put. (The aspect _reset_ holds the centre
  instead, because that is a proportion act, and holding an edge would make it
  drift.)
- **Drafts, not live commits.** The boxes hold what you type and commit on blur
  or Enter; Escape reverts. Committing per keystroke would resize the element
  three times on the way to "120" and leave two junk entries in the undo
  history. Enter only leaves the box, so the size lands once, as one undo step,
  and Escape's own blur commits nothing.
- **The lock applies.** With it on, typing one dimension carries the other, so
  the lock means the same thing here as it does on a drag handle. Setting both
  at once is not overruled: that IS the intent.
- **Clamped to 8…20000px.** A zero or negative box is not a shape, and a stray
  extra digit should not produce a canvas nobody can pan out of.
- The boxes **follow the element**: a drag-resize, an undo, or the lock
  carrying the other dimension all update what is shown.

## Scope

Boxed elements whose width and height are the person's to set, one predicate in `@livehuddle/document`
(`hasFreeSize`) that the settings dialog and the right-click menu both read. Arrows have no width and height to type.
The owner, 2026-11-30, of a Diagram Board: "a size accordion that does nothing". Every shape kind falls in one of three
groups, and a test lists each kind's group so a new kind cannot land without a decision:

| Group                      | Kinds                                                                                                                                                                                                                                                                                           | Size section | Resize handles            |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------------------------- |
| **Drawn to its box**       | Room, Corridor, Rug, Stage, Wall, Fence, Garden Fence, Cubicle Divider, Garden Path, Road, River, Bridge, Train Line, Grass, Pond, Swimming Pool, Festoon Lights, icons, stickers, the Long Table (a Meeting Table of the `long` type, drawn to its length); text, notes, images and link cards | Yes          | Yes                       |
| **Sized from its Type**    | Screen (its TV too), Poster, the five app boards (Diagram, Plan, Docs, Design, Knowledge)                                                                                                                                                                                                       | No           | Yes, within its bounds    |
| **Placed at its own size** | Every other piece: the seats, the furniture, the appliances, lamps, plants and trees, the care pieces, the Bed, Doors and Windows, the Room Sign, the Timer and Stopwatch, the Avatar Pad, the Portal and the Space's buttons                                                                   | No           | No (`isFixedSizeElement`) |

- **Drawn to its box**: the piece's drawing and its 3D model stretch to whatever box it has, so typing a size is a
  real act.
- **Sized from its Type**: the element's **Type** section (office.md "A piece's type") already offers its sizes
  (screen-and-room-sign.md "Sizes", poster.md "Sizes", app-boards.md "Sizes"), so a Size section beside it only
  repeated them. A hand drag still gives any size between its kind's bounds, and keeps its proportions
  (`aspectLocked`, set when it is placed).
- **Placed at its own size**: the drawing and the 3D model keep a fixed footprint, so a Size section would advertise a
  resize the piece ignores. Their handles were already gone (palette-drag-ghost.md "Placed pieces preview
  themselves"); an element stamped `fixedSize` joins them.

`Reset Aspect Ratio` still only shows for a shape with a canonical proportion
to return to, matching the Shape category's morph grid.
