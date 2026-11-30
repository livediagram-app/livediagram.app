# Wall pieces

Some pieces of a Space only make sense on a wall: a Fireplace, a Bookshelf, a Screen, a Notice Board, a Room Sign, a
Clock, a Dartboard, a Calendar Wall, a Photo Wall, a [Poster](poster.md) and a Hand Dryer (`WALL_MOUNTED` in `@livehuddle/document`).
The rule reads a piece's type as well as its kind (`mountsOnWall(kind, variant)`): a Screen of type
[TV](screen-and-room-sign.md#tv) stands free on the floor and is no wall piece, every other Screen is.
Dropped in the middle of a floor they float in the 3D view (the owner, 2026-11-18:
"fireplaces should only be placed on walls, some element types are designed for walls and should not be dropped in
other places").

## Only on a wall

- **Placing one** (a click, a drag from the palette, a drawn box, a paste or a duplicate) puts it on the nearest
  face of a wall: a Room's (box or Room Builder), a Corridor's or an Office Pod's. A piece that turns (a Fireplace, a
  Bookshelf) turns to face away from the wall into the room; one that does not (a sign, a board) hangs flat on a back
  wall's standing face, or stands edge on against a side wall as a blade sign. It slides along the wall to stay
  inside its run, and a piece longer than the wall is centred on it.
- **Aimed at a wall in 3D, it lands on the face you see** (QA, 2026-11-27: a Poster clicked onto a wall's face landed
  on its back face, out of sight): in the 3D view the floor point under the pointer lies behind the wall it is over,
  so for a wall piece the placing point is instead where the pointer's sight line meets the first wall standing in it
  (the face nearest the camera; a wall cut down is met only at its low height, a doorway only at its lintel), and it
  lands on that wall's face on the camera's side. Placing (a click, a drop, the preview) and dragging one both aim
  this way; where the sight line meets no wall, the floor point is used as before.
- **Held on its wall** (the owner, 2026-11-28: "Poster can easily be put behind the wall I am facing by accident"):
  in 3D a wall piece only ever goes on a face the camera sees. Where the sight line meets no wall it goes on the
  nearest face turned toward the camera, never the far face of the wall beside its floor point, at any turn of the
  view. Dragged, it stays on the face it is on and slides along it with the pointer; it moves to another face (round a
  corner, or across the room) only once that face is 32 px nearer than its own, so it never flickers between two.
  A wall piece never leaves the walls; only free-standing pieces come away from one ([3d-view.md](../008-canvas/3d-view.md)).
- **Never on a wall cut down** (QA 2026-11-28: a Room Sign dragged toward the front of a room jumped onto the front
  wall's outside face, which Edit cuts down out of the view's way, and vanished with it, over the door): a piece that
  hangs on its wall (all but the Fireplace and the Bookshelf, which stand on the floor) goes down with a cut wall
  ([3d-view.md](../008-canvas/3d-view.md) "Walls in front of you are cut away"), so in 3D it never goes on one. The
  sight line passes over a cut wall for it, and of the faces turned toward the camera it takes only those of
  standing walls (any face when no standing one is left).
- **Moving one** snaps it the same way when the drag ends, so it slides from wall to wall.
- **It rides its wall** (QA 2026-11-29: a Screen on a room's right wall stood in the middle of the room once the room
  was widened): resizing a box Room carries each wall piece on a wall the resize moves with that wall, across by the
  wall's move and along at the same fraction of the wall's length, kept inside it, as its Doors and Windows are
  (`hungPiecesFollowRooms` in `@livehuddle/document`, run with `doorsFollowRooms`). A drawn or turned room's pieces stay
  where they are.
- **Never over another** (the owner, 2026-11-28: posters dropped on an occupied wall stacked): a wall piece placed
  (a click, a drop from the palette, a drawn box) or let go after a drag where another wall piece already hangs on
  the same wall face, overlapping it, slides along that face to the nearest free spot, as Add Another Room Sign
  passes over a taken spot ([Screen and Room Sign](screen-and-room-sign.md#room-sign)): the free spots tried are just
  past each piece already on the face (a 12 px gap), kept inside the wall's run, and the one nearest where it was let
  go wins. A Door or a Window in that wall takes its stretch the same way, so a piece never hangs over a doorway or
  the glass (QA 2026-11-29: a Screen dropped on a back wall hung over the room's door). With no free spot on the face
  it stays where it landed. Only on release: mid-drag it follows the pointer
  over the others, and settles once when let go (`freeWallSpot` in `@livehuddle/document`). The preview while
  placing shows the spot it settles on. A paste or a duplicate keeps its place.
- **Read on the face it was put on** (QA 2026-11-29: a Screen snapped onto a back wall deep in a corner was read as
  hung on the side wall beside it, cut down in Edit, and vanished as it was dropped): a piece flush where the snap puts
  a piece on a face belongs to that face, however near another wall it stands.
- **One already on a wall stays where it is**: its middle along the wall and its edge within 24 px of the wall's
  face (or anywhere on a back wall's standing face), on the room's side of it.
- **No wall on the board**: it is placed where it was dropped, as before.
- The preview while placing shows where it will land, hung as it will hang: flat on a back wall, edge on against a
  side wall (QA 2026-11-29: a Dartboard's preview floated face on beside a side wall it then hung on edge on). The
  pointer's snap dot and its alignment guides step aside for a wall piece, which never lands under the pointer.

## Templates

Every template's wall pieces are on a wall: building a template runs its pieces through the same snap
(`onWalls` in `@livehuddle/templates`), and a test checks every template's wall pieces are left unchanged by it and
overlap neither each other nor any other piece's footprint.

## Share roles

Placing and moving are editing: an Editor's alone, as for any element. Participants and Viewers see the result.
