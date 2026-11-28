# Duplicate placement

Derived from [Canvas and palette](../canvas-and-palette.md) "Duplicate" and [Room Builder](../../009-elements/room-builder.md)
"Door" ("A duplicate slides along the wall"). Work Tracker 636.

## Domain and naming

- **Original**: the selected element (or the multi-selection) being duplicated; its id is in `sourceIds`.
- **Copy**: the duplicate, the original's fields under a fresh id (`freshCopyFields`), before it is placed.
- **Spot**: a candidate position for the copy, a move `{ dx, dy }` from the original's box.
- **Free**: a spot where the copy's box intersects (`rectsIntersect`, exclusive) no obstacle.
- **Obstacle**: every boxed element on the tab except the containers.
- **Container**: an element that is not an original and whose box holds the original's box wholly (its Room, a zone,
  grass, a floor). The innermost container (the smallest box) gives the **floor**: a rectangular Room's floor inside
  its walls (`ROOM_WALL` each side and front, `ROOM_BACK_FACE` at the back), anything else its box.
- **Wall piece**: a Door or a Window (`isWallPiece`).

## Behaviour and state

`apps/editor/lib/duplicate-placement.ts`, pure, called by `useElementDuplication`:

1. `placeDuplicate(source, copy, elements)` for a single selection:
   - A source that is not boxed (a retired arrow) returns the copy unchanged; the hook never copies one anyway.
   - A wall piece goes to step 3.
   - Anything else takes `duplicateOffset(sourceBox, elements, {source.id}, isBoxRoom(source))`.
2. `duplicateOffset(box, elements, sourceIds, room)`:
   - Sorts the elements into obstacles and containers in one pass, keeping the innermost container's floor.
   - Builds `DUPLICATE_SPOT_STEPS` rings of four spots in the order right, below, left, above: ring k moves
     `k * (box.width + gapX)` across or `k * (box.height + gapY)` down. `gapX = gapY = DUPLICATE_GAP`; for a Room,
     `gapX = -ROOM_WALL` and `gapY = -ROOM_BACK_FACE`, so the copy's wall stands on the original's (the shared-wall
     targets of `snapRoomWalls`).
   - A Room's spot is tested with its box inset by `ROOM_WALL` across and `ROOM_BACK_FACE` down, so a wall shared
     with the original or a neighbour does not count as covering it.
   - Picks the first free spot on the floor; else the first free spot; else the first spot (right, ring 1).
3. A wall piece: when it stands on a wall (`wallUnder`), tries `DUPLICATE_SPOT_STEPS` steps of
   `source.width + DUPLICATE_GAP` along the wall's direction, the + side then the - side each step, snapping each with
   `snapDoorToWall`; takes the first that is on a wall and whose centre stands farther than half the two widths from
   every other wall piece (the original included). Otherwise (standing free, or no clear stretch) it is placed by
   `duplicateOffset` as a box and snapped with `snapDoorToWall`, which leaves it free when no wall is within
   `DOOR_SNAP_REACH`.
4. `groupDuplicateOffset(elements, ids)` for a multi-selection: the union of the originals' `elementBounds`, placed by
   `duplicateOffset` (never as a Room); `{ DUPLICATE_GAP, DUPLICATE_GAP }` when none of the ids is on the tab. The hook
   moves every copy (of the ids and what they carry, `withRoomContents`) by it through `duplicateElements`, selecting
   the copies of the ids alone, then `snapMovedDoors` over the copies: a wall piece riding a
   copied Room is already on that Room's wall (a no-op), one whose Room stayed behind snaps onto a wall in reach.
5. A single Room, Corridor or Office Pod (Work Tracker 1452): `duplicateWithWallPieces(source, elements)` takes the
   move `placeDuplicate` gives the Room's copy, then copies the Room, every wall piece standing on its walls and
   everything it carries (`withRoomContents(elements, {source.id})`: `withCarriedContents` over `withAttachedDoors`,
   the set a move takes, never a locked piece) through `duplicateElements` by that same move, so each wall piece
   lands on the copy's same wall at the same place, with a fresh id and `freshCopyFields`. A copied wall piece whose
   centre stands nearer than half the two widths to a wall piece already on the tab (the copy shares the original's
   wall, where the original's own Door already stands) is dropped. It returns the copies, the Room's first; the hook
   commits them all in one commit and selects the Room's copy. Any other single piece is `placeDuplicate` as before.
6. The hook commits the copies (one undo step) and selects them, as before, and notes the pair in
   `apps/editor/lib/duplicate-origin.ts` (`noteDuplicate(sourceIds, copyIds)`, one slot, the latest duplicate).

## The toolbar keeps clear of the original

Work Tracker 849 (spec "Selection popover", "It never covers what you just duplicated").

- `useDuplicateOrigin(selectedIds, elements)` (`duplicate-origin.ts`, a `useSyncExternalStore` over the slot) answers
  the union of the sources' `elementBounds` while the selection is exactly the noted copies (same ids, any order),
  and null otherwise; a source deleted since reads as null. `CanvasSelectionToolbars` passes it as `avoid` to the
  `SelectionPopover` (single) and `FloatingToolbar` (multi).
- `useEdgeAwarePlacement(bounds, offset, zoom, gap, suspended, avoid)` (`packages/workbench`): inside the existing
  once-per-geometry flip guard, after the edge and chrome checks, when the box on its current side would intersect
  `avoid` (its canvas rect worked out from the measured size over `zoom`, centred on the selection with the current
  horizontal nudge) and the box on the other side would not, and the other side fits inside the canvas area, it flips
  there. Without `avoid` (livediagram, livedocuments, livedesign, liveplanner, and every selection here but a fresh
  copy) nothing changes.
- One slot only: a later duplicate replaces it, and nothing else clears it; it is never read unless the selection is
  exactly those copies, so a stale slot costs one id comparison per toolbar render.

## Errors and edge cases

- Nothing free within the rings: the copy lands right of the original, overlapping what is there (visible, never on
  the original itself).
- A piece inside a full Room: the floor has no free spot, so the nearest free spot off it wins.
- A Door on a wall too short for a second: no stretch is clear, so it falls back to a box spot and the nearest wall.
- A rotated element is placed by its unrotated box, as every box test on the canvas is.
- A turned Room (office.md "A Room turns") is placed as a piece, a gap away, never on the original's wall: its walls
  are not on its box. Its Doors ride the same move, so they stay on its turned walls.
- A Door on a wall the original shares with a neighbour is on the original's wall, so it is copied; it lands on the
  copy's wall, and is dropped only when a wall piece already stands there.

## Performance and limits

- One pass to sort the tab, then at most `4 * DUPLICATE_SPOT_STEPS` spots each tested against the obstacles: O(16 n).
  A wall piece adds at most `2 * DUPLICATE_SPOT_STEPS` wall snaps, each linear in the walls. It runs once per
  Duplicate press, never per frame.
- Measured: 5,000 pieces with every spot taken, under the 50 ms CPU budget (`duplicate-placement.test.ts`).

## Observability

- No new events: `trackDuplicated` fires as before with the placed copies.

## Testing

| Rule                                                                                   | Test                                                        |
| -------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| A large piece's copy lands beside it, clear of it                                      | `lib/duplicate-placement.test.ts`                           |
| Right, below, left, above, then a step further out; the right anyway with none free    | `lib/duplicate-placement.test.ts`                           |
| Containers never block; a Room's floor is preferred                                    | `lib/duplicate-placement.test.ts`                           |
| A Room shares the original's wall                                                      | `lib/duplicate-placement.test.ts`                           |
| A Door or a Window slides along its wall, clear of other wall pieces; a free one       | `lib/duplicate-placement.test.ts`                           |
| A multi-selection moves as one group; a Door left without its Room snaps               | `hooks/canvas/useElementDuplication.test.tsx`               |
| The copy is selected                                                                   | `hooks/canvas/useElementDuplication.test.tsx`               |
| A Room or a Corridor brings its Doors and Windows; one on a shared wall is not stacked | `lib/duplicate-placement.test.ts` "duplicateWithWallPieces" |
| The Room and its Doors are one commit, so one Undo                                     | `hooks/canvas/useElementDuplication.test.tsx`               |
| A Room's copy brings its furniture and hung pieces; a locked one stays behind          | `lib/duplicate-placement.test.ts` "duplicateWithWallPieces" |
| A multi-selection and a copy brings each room's contents                               | `hooks/canvas/useElementDuplication.test.tsx`               |
| Budget on 5,000 pieces                                                                 | `lib/duplicate-placement.test.ts` "duplicateOffset budget"  |

## Constants and configuration

| Constant               | Value               | Provenance / safe range                                            |
| ---------------------- | ------------------- | ------------------------------------------------------------------ |
| `DUPLICATE_GAP`        | `PASTE_OFFSET` (24) | The gap livediagram's library inserts leave (D129); 8 to 48        |
| `DUPLICATE_SPOT_STEPS` | 4                   | Four rings of four spots (D130); 2 to 8, each ring adds four scans |

## Defaults ledger

Rows D129 to D131 in [DEFAULTS.md](DEFAULTS.md).
