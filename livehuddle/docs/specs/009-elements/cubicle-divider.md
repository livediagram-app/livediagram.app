# Cubicle Divider

Status: **approved** (owner, 2026-11-30). A free-standing office partition: a low upholstered fabric panel on two
small feet that divides an open-plan floor into cubicles.

The owner (2026-11-30): "I want some free standing office cubicle seperators in office".

## Why

An open-plan Space of desks reads as one big table: nothing says where one team's corner ends and the next begins. In
a real office a row of low fabric screens does that, gives each desk a little privacy and still lets people see each
other's heads over the top. A Room is too much (walls, a doorway, its own call); a Fence is a garden piece. The
Cubicle Divider is the office's own screen, placed between desks and run in lines to make cubicles.

## The piece

A **shape kind**, `cubicle-divider`, in the palette's **Office** category, the last tile of the **Pods** group (after
the Nap Pod): like the pods it is a privacy piece
([The Space categories](../010-palette/palette-top-level-categories.md#the-space-categories)). Tile name **Cubicle
Divider**; its search words are cubicle, partition, divider, screen, separator and privacy.

- **Free-standing, never on a wall.** It stands on its own two feet anywhere on the floor; it is not wall-mounted
  (`mountsOnWall` is false), so it never snaps onto a Room's wall the way a Notice Board does.
- **One straight run, like a Fence** ([Fence](fence.md) "One straight run per element"). The panel lies along the
  element's **longer side**: a wide divider runs across, a tall one runs down. It is drawn to its size, so it
  **resizes along its length** to any run, and its thickness is the depth of its feet.
- **It turns.** **Rotate Left** and **Rotate Right** on the selection toolbar (and **R** / **Shift+R**) turn it a
  quarter about its middle, its length and thickness swapping, so it runs the other way in one press, as a Fence does.
- **Its default size** is 120 by 24 canvas px: about a desk's width long, the depth of its feet across.
- **No label and no settings `…`.** Like the other office pieces it is scenery, with nothing to write on it.
- **Its colour is its fabric.** Unstyled it is a soft blue-grey felt; the fill colour recolours the fabric. Its rail
  and feet keep their aluminium.

## How it looks

In the [furniture's style](furniture-art-style.md), the same drawing on the canvas and in an export (both draw from
`@livehuddle/document`'s `cubicleDividerParts`):

- **Running across**, seen front on: a fabric panel the run's whole length, a slim aluminium rail along its top and
  down both ends, a stitched seam along its middle, and under it two short aluminium legs, each on a foot that lies
  across the panel, with a soft shadow on the floor.
- **Running down**, seen from above: the panel's narrow fabric top down the middle under its rail, a foot across each
  end, and the near end's face showing at the bottom.
- **In Real 3D** ([3D engine](../008-canvas/3d-engine.md) "Block models"): a thin fabric panel about 1.4 m tall
  (shoulder height, so people's heads show over it), lifted a little off the floor on two legs, each standing on a
  foot that runs across the panel; an aluminium rail caps its top and both ends. It stands along its longer side,
  whichever way it runs, with a contact shadow under it.

## How it walks

**It blocks walking as a Fence does** ([Fence](fence.md) "Blocking"): its line is the centre line along its longer
side, end to end, with the wall pad of a Garden Fence (2 px), so a character stops at its face and slides along it.
Dividers placed end to end, or in an L or a U round a desk, make a cubicle a character walks into through its open
side. It is not a destination: clicking it walks you beside it, as clicking a Fence does.

## Share roles

- **Editor**: places, moves, resizes, turns, recolours and deletes dividers, like any element.
- **Participant**: has no palette, so places none; a Participant's character is blocked like everyone's.
- **Viewer**: cannot change a divider; a Viewer's character is blocked like everyone's.

## Not in scope

- **No bent dividers.** One element is one straight run; an L is two dividers.
- **No glass or frosted tops, no desk-mounted screens.** One fabric panel, standing on the floor.
- **No sound.** A divider does not change who hears whom; a Room or an Office Pod does that.
