# Room Builder blueprint

Derived from [Room Builder and Door](../room-builder.md).

## Files

| File                                                       | Role                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/avatar/src/room-outline.ts`                      | Pure geometry: `snap45`, `outlineWalls` (a custom room's walls), `doorLine`, `cutByDoors`, `nearestWall`, `pointInPolygon`                                                                                                                                                                                                                              |
| `packages/avatar/src/office-geometry.ts`                   | `roomWalls` reads `roomOutline` when a room has one                                                                                                                                                                                                                                                                                                     |
| `packages/avatar/src/collision.ts`                         | `fenceSegments` cuts room walls at every door on them                                                                                                                                                                                                                                                                                                   |
| `packages/document/src/room-builder.ts`                    | `createOutlinedRoom` (the tool's commit), `roomOutlinePoints`, `snapDoorToWall`, `snapMovedDoors`, `withAttachedDoors`, `onFloorOf`                                                                                                                                                                                                                     |
| `packages/document/src/room-carry.ts`                      | `carriesContents(el)` (Room, Corridor, Office Pod), `withCarriedContents(elements, ids)`: what a moved carrier takes along (centre on its floor; a wall piece or Room Sign on its walls, a shared wall narrowed to the side it hangs on; transitive; locked pieces stay), used by the boxed drag, the nudge and the snap that skips carried wall pieces |
| `packages/templates/src/template-room-carry.test.ts`       | Every template tab: each wall-mounted piece rides a carrier, none rides two side by side                                                                                                                                                                                                                                                                |
| `packages/document/src/validate-shape.ts`                  | `roomOutline` validation                                                                                                                                                                                                                                                                                                                                |
| `packages/document/src/call-geometry.ts`                   | A custom room's zone is its outline (`CallZone.polygon`)                                                                                                                                                                                                                                                                                                |
| `packages/document/src/svg-render-office-art.ts`           | Export: a custom room's floor and walls, a door                                                                                                                                                                                                                                                                                                         |
| `apps/editor/lib/draw-mode.ts`                             | `PendingDraw` `{ type: 'room-walls' }` and its banner                                                                                                                                                                                                                                                                                                   |
| `apps/editor/components/canvas/useCanvasPolygonGesture.ts` | The click-to-place gesture, shared with the polygon; the 45-degree snap and closed-only finish in room mode                                                                                                                                                                                                                                             |
| `apps/editor/components/canvas/CanvasDrawPreview.tsx`      | The walls' preview at wall thickness                                                                                                                                                                                                                                                                                                                    |
| `apps/editor/hooks/canvas/useShapeDrawing.ts`              | `beginRoomWalls`, `commitRoomWalls`                                                                                                                                                                                                                                                                                                                     |
| `apps/editor/components/canvas/collab/RoomView.tsx`        | `OutlinedRoomView`, `DoorView`                                                                                                                                                                                                                                                                                                                          |
| `apps/editor/hooks/canvas/useBoxedDragHandlers.ts`         | Doors on a moved room's walls ride its drag                                                                                                                                                                                                                                                                                                             |
| `apps/editor/hooks/canvas/useEditorDrag.ts`                | A moved door snaps onto the nearest wall each frame                                                                                                                                                                                                                                                                                                     |
| `apps/editor/app/document/[id]/useElementCreation.ts`      | A dropped door snaps onto the nearest wall                                                                                                                                                                                                                                                                                                              |

## A Door on a back wall (Work Tracker 1042)

- `packages/document/src/back-wall-doors.ts`: `backWallDoors(elements)` finds, for every rectangular Room (not one
  with a `roomOutline`), the Doors standing on its back wall line (`y + ROOM_BACK_FACE - ROOM_WALL / 2`, by
  `doorLine` and `doorSpanOnWall`) as `{ from, to }` spans in the room's px, and the set of those door ids;
  cached per elements array (a WeakMap), rooms x doors per board. `backWallRuns` is the back band's runs between
  doorways (and an older room's `roomDoor: 'n'`).
- `roomParts(width, height, door, backDoors)` breaks the back wall's `panel` and `face` with `backWallRuns`.
  `glassRoomArt(el, backDoors)` breaks its faces the same way and cuts the back wall's pane at the doors
  (`cutByDoors`).
- Canvas: `components/canvas/collab/back-wall-doors-store.tsx` (`BackWallDoorsProvider` round the element list in
  `CanvasElementsLayer`, a state store set before paint; `useRoomBackDoors(id)` and `useDoorOnBackWall(id)` read
  their slice, so only rooms and doors whose spans changed re-render). `RoomView` and `GlassRoomView` take the spans;
  `DoorView` on a back wall drops its `floor` and `jamb` parts. A placement
  preview has no provider: no spans.
- Export: `renderElementsToSvg` and the editor's `export-tab.ts` pass `backWall: backWallDoors(elements)` through
  `BoxedExportOptions` to `svgElementBody`, `svgBehaviourFace`, `roomSvg`, `glassRoomSvg` and `doorSvg` (same rule).
- Tests: `back-wall-doors.test.ts` (each of the four walls, a Room Builder room, glass, the export)
  and `back-wall-doors-store.test.tsx` (the canvas's room and door, back wall and side wall).

## Notes

- `roomOutline` corners are the walls' centre line as 0..1 fractions of the element box, which is the outline's
  bounds grown by `ROOM_WALL / 2`; a custom room is created `aspectLocked` so 45-degree walls stay 45 degrees.
- A door is "on" a wall when its centre is within 2 px of the wall's centre line and its rotation is parallel to it
  (mod 180, within 1 degree); only then does it cut the wall or ride the room.

## Door types, room and rug presets, the Corridor

Derived from [Door types](../room-builder.md#door-types), [Room presets](../office.md#room-presets),
[Rug types](../office.md#rug-types) and [Corridor](../corridor.md) (Work Tracker #543, #598, #599).

| File                                                              | Role                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/avatar/src/corridor.ts`                                 | `corridorWalls(el)`: a corridor's walls in canvas px, turned by its rotation; `corridorShape`, `CORRIDOR_ARM`                                                                                                                                                                                                                                           |
| `packages/avatar/src/collision.ts`                                | `fenceSegments` adds a corridor's walls, cut by the doors on them                                                                                                                                                                                                                                                                                       |
| `packages/document/src/piece-variants.ts`                         | `DOOR_VARIANTS`, `RUG_VARIANTS`, `CORRIDOR_VARIANTS`, `pieceVariant(el)` (the stored type, or the first), the sizes, `corridorPaths`                                                                                                                                                                                                                    |
| `packages/document/src/shape-variants.ts`                         | `applyShapeVariant` stores a door's, rug's or corridor's `variant` and its size; a room preset's size, name, outline                                                                                                                                                                                                                                    |
| `packages/document/src/room-preset-shapes.ts`                     | `ROOM_PRESETS`, `roomAsPreset`, the point a shaped preset's Door snaps to (`roomPresetDoorAt`), `outlineNameAlign`                                                                                                                                                                                                                                      |
| `packages/document/src/room-presets.ts`                           | `ROOM_PRESET_LAYOUTS`: each furnished preset's pieces; `roomPresetCompanions` places them, spread with the room                                                                                                                                                                                                                                         |
| `packages/document/src/door-art.ts`                               | `doorArt(width, height, variant)`: each type's parts with their open and shut poses, for the canvas and the export                                                                                                                                                                                                                                      |
| `packages/document/src/svg-render-doors.ts`                       | The export's `doorSvg` (over `doorArt`) and `corridorSvg` (over `corridorPaths`)                                                                                                                                                                                                                                                                        |
| `packages/document/src/rug-art.ts`                                | `rugParts(width, height, variant)`: each patterned rug drawn to its size, in `tint`, `sheen` and `dye` parts                                                                                                                                                                                                                                            |
| `packages/avatar/src/furniture-art.ts`                            | The `tint`, `sheen` and `dye` part roles and their opacities (`FURNITURE_WEAVE`), re-exported by `seating.ts`                                                                                                                                                                                                                                           |
| `packages/document/src/room-builder.ts`                           | `wallsOf` and `doorOnRoom` read a corridor's walls, so doors snap onto it, ride it and follow its resize                                                                                                                                                                                                                                                |
| `packages/document/src/room-carry.ts`                             | `carriesContents(el)` (Room, Corridor, Office Pod), `withCarriedContents(elements, ids)`: what a moved carrier takes along (centre on its floor; a wall piece or Room Sign on its walls, a shared wall narrowed to the side it hangs on; transitive; locked pieces stay), used by the boxed drag, the nudge and the snap that skips carried wall pieces |
| `packages/templates/src/template-room-carry.test.ts`              | Every template tab: each wall-mounted piece rides a carrier, none rides two side by side                                                                                                                                                                                                                                                                |
| `packages/document/src/validate-shape.ts`, `element-fields.ts`    | `variant` validated (`isPieceVariant`) and listed                                                                                                                                                                                                                                                                                                       |
| `apps/editor/components/canvas/collab/RoomBuilderViews.tsx`       | `DoorView` draws `doorArt`; `CorridorView`                                                                                                                                                                                                                                                                                                              |
| `apps/editor/components/canvas/PieceArt.tsx`, `FurnitureView.tsx` | A patterned rug draws `rugParts` at its own size; the weave roles paint unstroked                                                                                                                                                                                                                                                                       |
| `apps/editor/components/palette/palette-floor-presets.tsx`        | The Room, Corridor, Door and Rug preset tiles and their glyphs                                                                                                                                                                                                                                                                                          |
| `apps/editor/components/canvas/collab/PlacementPreview.tsx`       | The preview draws the armed or dragged preset (its `variant`)                                                                                                                                                                                                                                                                                           |

Notes:

- `variant` is written only by `applyShapeVariant` for the kinds `storesVariant` names (door, rug, corridor), and
  only a value the kind takes; a room preset's variant is never stored (the preset is its size, name and outline).
- A door's parts carry `open` and `shut` poses (`rotate` about an origin, or a `dx` slide); the canvas sets the pose
  as a CSS transform under the 180 ms door transition (`.lh-door-leaf`, `.lh-door-swing`), the export bakes the current
  one in. The open leaf and swing reach past the box by up to `doorOverhang(width, height)` (`width - height / 2`,
  `door-art.ts`); the PNG (and the PDF's raster fallback) rasters a Door's SVG in a frame padded by it
  (`renderTabToCanvas`), so the swing the SVG draws is never cropped. Paints are data too: a revolving drum's floor is
  `pane` (the glass wash, unoutlined).
- Workbench's shared `CategoryFlyoutSide` lifts the side panel against the floor the flyout kit gives it
  (`category-flyout-kit.tsx` `sideFloor`: `[data-canvas-root]`'s bottom), at its settled height
  (the opening animation's scale divided out, `animationScale`), re-measured on `animationend`, resize and a
  ResizeObserver.
- The Long Table (office.md "Long Table") is the Meeting Table's `long` variant: `@livehuddle/avatar/seats`
  `longTableLength(width, height, facing)` gives its length (across the box, or down it on its side) and
  `longTableSeatViews(length)` its seats in each drawing (`seatPoints` reads `variant`); `@livehuddle/avatar/
furniture-art` `longTableArt(width, height, facing)` (re-exported by `office.ts`) draws its front, back and side on
  those grids, both cached by length, for `FurnitureView`, the export's `furnitureArt` and `turnPiece`.
- A corridor's arm is `min(CORRIDOR_ARM, the box's shorter side)`; its walls are polylines along each arm's sides at
  `ROOM_WALL / 2` in, stopping at the open ends; the drawing's walls are the same lines, stroked as a room's.
- The palette drag hands the preview its `variant` (`PaletteDragPreview.variant`), so a dragged preset previews at
  its own size and shape.
- A piece's type in place (office.md "A piece's type", Work Tracker 628): `packages/document/src/piece-type.ts`
  `RETYPED_KINDS` (door, rug, corridor, meeting-table), `changesType`, `withPieceType(el, type)` (D234: the type's
  fresh box, turned to the piece's facing, about the old centre; the first type clears `variant`; `aspectLocked` as the
  type places it; everything else kept). `apps/editor/components/palette/piece-type-tiles.ts` `pieceTypeChoices(kind)`
  reads the kind's palette cards (the Door, Rug and Corridor preset tiles; the Meeting Table and Long Table tiles) for
  each type's caption and glyph; `PieceTypeMenuSection` draws them as tiles (2 columns, 3 for more than four types)
  under the `TypeMenuGlyph`, first in the element menu's Tools; `useDataShapeSetters.setPieceTypeSelected(kind, type)`
  retypes every selected piece of that kind in one commit through `retypePiece(el, type, elements)` (a Door on a
  wall, `wallUnder` in room-builder.ts, is re-snapped by `snapDoorToWall` to clear the wall's ends, and kept as it was
  when the type is wider than the wall; `pieceTypeFits` disables that tile under a HoverCard), no commit and no
  telemetry when nothing changes, then `Element · Changed · <Kind>`. A Corridor's Doors (Work Tracker 1453):
  the same commit runs `retypeCorridorDoors(before, after)` (`packages/document/src/corridor-retype-doors.ts`) over the
  retyped board: for every corridor whose `variant` changed, each wall piece that stood on its old walls
  (`onRoomWall(piece, old)`) is re-seated, in board order, on the new corridor's wall segments (`corridorWalls`) that
  are at least the piece's width long: the nearest such segment to its centre (`nearestWall` with the piece's half
  width, so clear of the segment's ends), skipping a spot whose centre stands nearer than half the two widths to a wall
  piece already there (one not on the old walls, or one re-seated before it); then `snapDoorToWall(piece, [corridor])`
  turns it to the wall and the corridor's floor colour (a Window to face in). A piece no segment can hold is removed;
  `removed` counts Doors and Windows apart, and `setPieceTypeSelected` hands `corridorDoorsNotice(removed)` to the
  `notify` dep (the editor's `toast.info`) after the commit. Nothing removed, no notice. The selection menu (`MultiSelectionContextMenu`)
  renders the section for `selectionTypeTarget(selection, menu.elementId)`: the `multi` menu state carries the member
  right-clicked (`elementId`), passed by `@liveworkspace/workbench`'s `useCanvasSelectHandlers` as
  `onMultiContextMenu(x, y, id)`.
- A rug turns flat (`turnFlat` in `furniture-facing.ts`): its box's sides swap about its centre when it goes onto its
  side or comes back, whatever its type, so a Round rug stays a circle (it used to take the Oval's drawing's
  proportions).
- The Long Table tile (`tools:long-table`, `room-tiles.tsx`, `LongTableIcon`) is `{ kind: 'meeting-table', variant:
'long' }`, after the Meeting Table in Office's catalogue order.
- A room preset's pieces stand at their layout place from the room's top left (`roomPresetCompanions`), never scaled:
  a preset always lands at its own size (`dropsAtOwnSize`).
- On a phone the shared `CategoryFlyoutSide` takes `minHeight: flyoutHeight` (the flyout's height, from
  `sidePlacement`) where the kit sets `sideCoversFlyoutOnPhone`, so it
  covers the whole flyout however few presets it holds, as a `flex flex-col` whose body is `grow`, so the footer
  pins to the bottom.

## Windows and glass walls

Derived from [Window](../room-builder.md#window), [Glass walls](../office.md#glass-walls) and the glass room bullet of
[Meeting rooms and the stage](../../012-collaboration/meeting-rooms-and-stage.md) (Work Tracker #538, #539).

| File                                                             | Role                                                                                                                                                                                                                                                                                                                                                    |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/document/src/room-builder.ts`                          | `isWallPiece` (a Door or a Window); `snapDoorToWall` snaps either, turning a Window to face in (`facesInside`); `onRoomWall` for riding                                                                                                                                                                                                                 |
| `packages/document/src/room-carry.ts`                            | `carriesContents(el)` (Room, Corridor, Office Pod), `withCarriedContents(elements, ids)`: what a moved carrier takes along (centre on its floor; a wall piece or Room Sign on its walls, a shared wall narrowed to the side it hangs on; transitive; locked pieces stay), used by the boxed drag, the nudge and the snap that skips carried wall pieces |
| `packages/templates/src/template-room-carry.test.ts`             | Every template tab: each wall-mounted piece rides a carrier, none rides two side by side                                                                                                                                                                                                                                                                |
| `packages/document/src/window-art.ts`                            | `windowArt(width, height)`: frame, pane, mullion, sill and the light patch (`WINDOW_LIGHT`), for the canvas and the export                                                                                                                                                                                                                              |
| `packages/document/src/glass-walls.ts`                           | `GLASS_ROOM_VARIANT`, `isGlassRoom`, `glassRoomArt(el)`: a glass room's floor, wall band, pane line, mullions, back face and glints                                                                                                                                                                                                                     |
| `packages/document/src/piece-variants.ts`                        | `room: ['solid', 'glass']` in the stored variants, so `pieceVariant` reads a room's wall style                                                                                                                                                                                                                                                          |
| `packages/document/src/room-preset-shapes.ts`, `room-presets.ts` | The Glass Room preset (`variant: 'glass'` on the room), empty                                                                                                                                                                                                                                                                                           |
| `packages/document/src/svg-render-doors.ts`                      | The export's `windowSvg` and `glassRoomSvg`                                                                                                                                                                                                                                                                                                             |
| `apps/editor/components/canvas/collab/WindowView.tsx`            | `WindowView` (light patch by `useCanvasSurface`), `GlassRoomView`                                                                                                                                                                                                                                                                                       |
| `apps/editor/components/palette/CollabMenuSections.tsx`          | `RoomWallsMenuSection`: Solid and Glass tiles, every room; `setRoomWallsSelected` in `useDataShapeSetters`                                                                                                                                                                                                                                              |
| `apps/editor/components/canvas/collab/PlacementPreview.tsx`      | A Window previews snapped onto its wall as a Door does                                                                                                                                                                                                                                                                                                  |

Notes:

- A Window is a placed office piece drawn to its size (`SIZED_OFFICE_KINDS`), no footprint and no door line: the
  collision (`fenceSegments`) and the path finder never see it, so its wall stays whole. `doorOnRoom` stays Doors only
  (a Walk There heads for a Door, never a Window); `withAttachedDoors`, `doorsFollowRooms` and `snapMovedDoors` take
  every wall piece.
- Stacking: `paintOrder` puts a Window in the backdrop tier with its own rank after the floors (`backdropRank` 3, array
  order among windows), so its frame and light paint over its room and rugs and under all furniture.
- Facing in: after snapping to the wall's angle `a`, the point half a wall plus 4 px along the window's local +y
  (`(-sin a, cos a)`) is tested against the walled piece's floor (a rectangle's `roomInterior`, a custom room's outline,
  a corridor's floor turned by its rotation); outside, the window turns to `a + 180`. Either way it is parallel to the
  wall, so it still stands on it for riding.
- A glass room is any `room` with `variant: 'glass'`: `roomWalls`, `roomZones`, `roomInterior` and the api's hearing
  check read the shape, never the variant, so walking, pathing and calls are a room's. `applyShapeVariant` stores
  `glass` (it is a room variant `storesVariant` names); a room preset carrying `variant` stores it too.
- A Window's View (room-builder.md "Its View"): `packages/document/src/window-view.ts` holds `WINDOW_VIEWS`, the
  settings' `WINDOW_VIEW_CHOICES` (Auto first), labels and hover card hints, `windowViewOf` (absent or unknown is
  `auto`), `windowViewPatch` (Auto writes `undefined`) and `windowScene`; `validate-shape.ts` checks `windowView`.
  `window-art.ts` `windowPaneLook(pane, windowView)` gives the 2D pane: `glass` (Auto, unchanged), `scene` (sky and
  land boxes in `WINDOW_SCENE_BANDS`) or `clear` (`SEE_THROUGH_OPACITY` and a glint), drawn by `WindowView` and the
  export's `windowSvg`. The editor: `hasPieceSettings` (`OWN_SETTINGS` holds `window`), `WindowViewMenuSection` with
  `WindowViewTiles` (picture tiles on the shared `LookTile`) in `ElementDataSections`, and
  `useDataShapeSetters.setWindowViewSelected` (one commit, `Element · Changed · Window`). Passed to the menu by
  `EditorContextMenuHost`, which renders only for an Editor. The 3D side is the sky-and-weather blueprint's window
  views. Tests: `window-view.test.ts`, `useDataShapeSetters.window.test.ts`, `WindowViewMenuSection.test.tsx`,
  `sky-builders.test.ts`, `sky-scene.test.ts`.

## Doors open on their own (2026-11-27)

- No stored state: `packages/document/src/retired-door-swing.ts` `dropRetiredDoorSwing(tab)` strips any element's
  `doorClosed`, run by the stored-tab migration beside `dropRetiredLocks`. `doorClosed`, `toggledDoor`,
  `isNextToDoor`, `useDoorToggle`, `avatar-door-press`, `can.swingDoor`, `shutDoorLines` and the path finder's
  shut-door goal are gone; `fenceSegments` cuts every wall at every Door.
- The plan draws every door in its open pose (`doorArt`'s `motion.open`), the export likewise.
- The 3D view's opening is `lib/real-3d/scene-doors.ts` and `components/canvas/real-3d/door-motion.ts` (3d-engine
  blueprint).
- Tests: `packages/avatar/src/collision.door.test.ts` (a door saved shut is a way through; walks at an angle, at every
  Size, pass the doorway), `lib/real-3d/scene-doors.test.ts` (the open and close rule, each type's parts),
  `retired-door-swing.test.ts`.
