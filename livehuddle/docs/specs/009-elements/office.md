# Office

Pieces that turn a canvas into a **virtual office** people walk around in [Avatar mode](../008-canvas/avatar-mode.md):
a **Room**, a **Meeting Table**, a **Plant**, a **Bookshelf**, a **Water Cooler**, a **Coffee Machine**, a **Rug** and
a **Stage**; an **Office Pod** for two; a bar (a **Bar**, a **Bar Stool**, a **Drinks Cabinet** and a **Drinks
Fridge**); and a garden (an **Outdoor Plant**, a **Tree**, a **Garden Path**, **Grass** and a **Garden Fence**).
With the [Chair, Desk and Sofa](chair.md), the [Fence](fence.md) and [speech bubbles](../008-canvas/avatar-mode.md#speech-bubbles),
a team can lay out reception, desks, a meeting room, a kitchen and a lounge, then sit, talk and grab a coffee together.
The [Social pieces](social-pieces.md) add a Notice Board, a Clock, a Fun corner (Jukebox, Ping-Pong Table,
Pool Table, Foosball Table, Arcade Machine, Dartboard, Fireplace), a Vending Machine, a Bean Bag and a Reading Nook,
and outdoor seating, a Fountain, a Pond and a Campfire for the garden.
The [Office amenities](office-amenities.md) add a Printer, a Copier, Lockers, a Coat Rack and an Umbrella Stand, a
kitchenette (Kitchen Counter, Kitchen Sink, Fridge, Microwave, Kettle) and a restroom (Toilet Cubicle, Washbasin, Hand
Dryer, and a Restroom room preset).
The [Venue pieces](venue-pieces.md) add Pillars and Columns, a Car Park and a Bike Rack, a Swimming Pool, and Stage
Curtains and a Podium for the Stage.
The [Road](road.md) adds a two-lane street for outside a site's gate, with the odd car driving by.
A meeting room gets a [Screen and a Room Sign](screen-and-room-sign.md) (the **Meet** category), and a busy room
or a closed pod can be [knocked on](../012-collaboration/knock.md).

## Why

Avatar mode gave people a body on the canvas, and the chair, desk, sofa and fence gave it furniture and edges. An
office needs places: rooms with doors to walk through, a table to meet round, the water cooler people drift to,
and enough plants and shelves that it feels like somewhere. Each piece is ordinary canvas content an author
places, so an office is drawn with the same tools as a diagram.

## Where they live

Shape kinds spread over several of the palette's Space categories ([The Space categories](../010-palette/palette-top-level-categories.md#the-space-categories)): `room`, `corridor` and `rug` in **Rooms**
(with the fence), `meeting-table` in **Office**'s **Desks** group (with the chair and desk; its [Long Table](#long-table) a tile of
its own beside it), and `plant`, `bookshelf`,
`water-cooler` and `coffee-machine` in **Office** (the Stage's tile, now in **Venues**, from Work Tracker #319 part 4), where the
[Office amenities](office-amenities.md#where-they-live) group them under Equipment and Breakout. `sofa` is in **Breakout**, `office-pod`
in **Pods**; `stage` is in **Venues**; `bar`, `bar-stool`, `drinks-cabinet` and `drinks-fridge` are in **Bar** (a category of its own again since 2026-11-30), and `outdoor-plant`, `tree`, `garden-path`, `grass` and `garden-fence` are
**Garden**'s **Plants** and **Paths** groups
([Groups in a flyout](../010-palette/palette-top-level-categories.md#groups-in-a-flyout)).
Every one is drawn from the room's camera like the furniture ([Chair](chair.md#facing)): upright, legs and
pots on the ground, a contact shadow below. Each is an ordinary element otherwise: move, resize, group, copy,
theme, export. None has a settings `…`; a room's one setting, a stage's two, a table's and a rug's are in the element
menu, and a piece with types changes its type there ([A piece's type](#a-pieces-type)).

## Room

Four walls round a floor, with a doorway; its name shows on the Room Signs an Editor hangs on its walls.

- **Drawn as a room seen from the front and above**: the floor in the element's fill, the back wall along the top
  showing its face (so it reads as a wall standing up, not a line), the side walls as bars, the front wall a low
  bar you see the top of. Walls are a fixed thickness however big the room, so a big room is a big floor, not
  thick walls.
- **The doorway is a Door.** A new Room comes with a [Door](room-builder.md#door) piece standing in the middle of
  its front wall: an element of its own on top of the room, so a click selects it (not the room under it), a drag
  slides it along the walls (onto any wall of the room, snapping as every Door does), and Delete removes it like any
  piece. The room itself stores `roomDoor: 'none'` and draws no gap of its own; the Door cuts the wall. Adding the
  room and its Door is one change: one undo takes both away. Every way a Room is added does this: a tap or a draw
  with the tile armed, a drop from the palette, and a template's rooms (`roomWithDoorPiece` in
  `@livehuddle/document`, which also stands a Door where a template asked for a doorway on another wall). Delete
  the Door for a closed room you reach only through a [Portal](portal-element.md); add more Doors for more ways in.
- <a id="placing-selects-every-piece"></a>**Placing selects every piece.** An insert that lands several elements at
  once (a Room with its Door, a [room preset](#room-presets) with its Door and furnishings, the
  [Restroom](office-amenities.md#the-restroom-preset)) leaves all of them selected, as one multi-selection, so the
  very next drag moves the room and everything in it together, and one undo puts it back. Every way they land does
  this: a tap or a draw with the tile armed, and a drop from the palette. An insert of one element (a chair, a
  plant, a Room Builder room) stays a single selection, with its element menu and, for a sticky, its caret. Only a
  text-first element opens for typing as it lands; a placed piece (a chair or any seat, a desk, a plant, every piece
  `isPlacedShape` names) never does (`opensForTypingOnPlace`), so a stray key after placing a Chair no longer becomes
  its label (QA 2026-11-27: a Chair called "r"). The room
  still goes in behind everything; selecting its pieces changes no order. The owner asked for this (2026-11-07):
  "When I add a room, like the office, I often want to drag it to a new position, but only the room is selected once
  dropped, not all the items in it." It replaces "the room keeps the selection".
- **Older rooms keep their built-in doorway.** A room stored before this (`ShapeElement.roomDoor`: `'n' | 'e' |
's' | 'w'`, absent meaning the front wall `'s'`) still draws, walks and calls exactly as it did: a centred gap in
  that wall, 96 canvas px wide (narrower if the wall is short), leaving a character 72 px to walk through once the
  wall ends keep their reach, with a mat across it. Nothing is migrated: the stored room is left as it is, so an
  older client reading a new Space and a new client reading an old one both see the walls they expect (converting
  on load or on first edit would rewrite rooms nobody touched, and a half-converted room would have two doorways
  or none). Such a room's element menu still has the **Room** section (Top, Right, Bottom, Left, None) for its
  built-in doorway; a room with no built-in doorway (`'none'`, every new one) shows no such section, since its
  doors are Door pieces.
- <a id="the-name"></a>**The name** is the element's label: "Kitchen", "Meeting Room 2". It names the room's call, its
  Directory entry, a knock and its Room Signs, but **no name plate is drawn on the room** (the owner, 2026-11-28:
  "remove the default room names from rooms, let people add one from the element menu when editing if they want one
  and let them place it on the wall where they want"): not on its back wall, not over its door, not on its floor,
  in 2D or in 3D. A room's name shows on a wall only on a [Room Sign](screen-and-room-sign.md#room-sign) hung there.
  - **New rooms arrive unnamed**: a placed Room, every [preset](#room-presets) and a room drawn with the
    [Room Builder](room-builder.md) have an empty label (a preset's name is its tile's, not the room's). An unnamed
    room's sign reads **Room**. The Restroom preset keeps its name, **Restroom**: it brings its own Room Sign by the
    door ([Office amenities](office-amenities.md)).
  - **Add Room Sign**: in Edit, the room's element menu holds an **Add Room Sign** button under its Room name field
    (**Add Another Room Sign** once one of its signs is up), and so does the
    [Quick Style panel](../008-canvas/space-quick-style.md) under its own. It hangs a Room Sign flush on the inside face of the
    room's back wall, a quarter of the way along (where the plate used to be), or on the nearest inside face of a
    room with no straight back wall (a spot another sign holds is passed over for the next free one along the wall:
    three quarters, the middle, then the eighths; QA 2026-11-28), as one change (one undo), closes the menu and selects the sign. The sign shows
    the room's name, typed in the Room name field; the Editor drags it along any wall like every wall piece
    ([Wall pieces](wall-pieces.md): it lands flush on the nearest wall face), and a sign moved onto another room's
    wall names that room.
  - **Templates** keep their rooms' names as data (calls, the Directory and the signs they hang by doors read them),
    and draw none on their rooms either; a template's own Room Signs are the names it shows.
  - **Existing Spaces** keep every room's name as stored: nothing is deleted or rewritten. Their plates are no longer
    drawn; an Editor who wants a name on a wall adds a Room Sign.
  - **Share roles**: Add Room Sign is an Editor's alone (the menu offers it only where `can.writeText(room)` holds, as
    the Room name field); a Participant and a Viewer can neither add nor move a sign
    ([Screen and Room Sign](screen-and-room-sign.md#share-roles)).
  - **Room name field** (owner, 2026-11-27: "Add Room name to the Room Modal"): the room's settings dialog (its
    element menu's **Room** row) opens on a **Name** section holding a **Room name** text field, and the Quick Style
    panel ([Quick Style for a Space](../008-canvas/space-quick-style.md)) leads with the same field while one room is
    selected. It shows the stored label; what is typed is kept as a draft and saved on blur or Enter (Escape puts
    the stored name back), trimmed, as one undoable change, the same commit as renaming the room in place on the
    canvas. An unchanged name saves nothing. Cleared, the room has no name and its signs read **Room**. At most
    `ROOM_NAME_MAX` (80) characters.
  - **Editors only** ([Share roles](../013-workspace/share-roles.md): "Place, move, rename or delete Space
    elements"): the field renders only where `can.writeText(room)` holds; a Participant and a Viewer have no
    settings dialog or Quick Style panel, and the server's participant content rule keeps a room's label as stored.
- **The walls block** walking exactly as a [Fence](fence.md#blocking) does: same reach, same slide along them, from
  either side; a Door (or an older room's built-in doorway) does not. A character inside a room with no door stays
  inside until it takes a portal.
- **It is private** while calls are on: everyone inside hears the people near them inside, by distance, and
  nobody outside hears them; the walls block sound as they block walking, and the doorway's threshold is the line
  of the walls ([Meeting rooms and the stage](../012-collaboration/meeting-rooms-and-stage.md#rooms-are-calls-part-1-built)).
- **Any shape, any doors**: the [Room Builder](room-builder.md) draws a room of any outline wall by wall, snapped
  to 45 degrees, and a [Door](room-builder.md#door) put on any wall of any room is another way through it.
- **It is the floor, not a destination**: standing in a room never rings it as the element you are on, and it is
  placed **behind everything** on the tab, so furniture dropped in it stands on its floor. Not aspect locked: a
  room is any shape of rectangle. Default 480 × 320.
- **Dropped, then sized.** A Room is added like a placed piece: with its tile armed, the room itself follows the
  pointer at its default size, and a click (or a press-and-drag, which places it where the press began) drops it
  there; there is no draw-to-size box (`dropsAtOwnSize`). Unlike a placed piece it keeps its resize handles, so it
  is sized after it lands. The [Room Builder](room-builder.md) keeps its own wall-by-wall gesture.
- **Rooms line up.** Moving, resizing, dragging in from the palette or placing an armed Room (by click, or by Enter at
  the middle of the view) snaps it to its neighbours like any element (edges and centres, with the alignment guides),
  and also **wall to wall**: a room dropped roughly beside another lands on the other's wall line, so the two **share
  one wall** instead of standing two walls back to back (box edge to box edge leaves a double wall). Side by side the
  rooms overlap by a wall's thickness; one below another stands its back wall face on the other's front wall line. The
  guide is drawn along the shared wall line, spanning both rooms. A resize lands the moving wall the same way, its
  opposite wall staying put.
  - **Generous reach** (the owner, 2026-11-27: "when I add new rooms via edit they also snap to another room and don't
    have a double wall"): the shared wall reaches 80 canvas px, against the 6 px of an edge snap, so a room put down
    box edge to box edge, a little apart or a little over another still shares its wall; at the 60 % or so a Space is
    edited at in the 3D view that is about 50 screen px. It stays under a Corridor's width, so a gap left for one is
    kept. Within that reach the shared wall wins its axis over any edge snap.
  - **Only beside it**: a room shares a wall only with a room beside it on the other axis (their spans overlap), never
    with one far above or below whose wall line merely passes near; that one lines up by its edges.
  - **At its own size**: an armed Room preset snaps at the preset's size, as its preview stands and as it lands, not
    the plain Room's; the click lands it where its preview stood (the press is not snapped as a drawn shape's corner).
  - **Corridors and pods too** (the owner, 2026-11-28: "some rooms aren't connecting"): a Room, a Corridor or an
    Office Pod, upright, lands on the wall line of any of the three beside it, so a room dropped against a corridor
    shares the corridor's wall, and a corridor dropped against a room shares the room's, never standing a second wall
    beside it or leaving a strip of floor between. Facing walls meet: its left wall on the other's right, its back wall
    on the other's front, and so on; a corridor's open ends have no wall to share.
  - Custom rooms (a shaped preset, a Room Builder room) snap by their box only (their walls are not on it).
  - Cmd / Ctrl places freely, as every snap ([Snap override](../008-canvas/snap-override.md)): a move, a resize, a drag
    in from the palette and an armed Room's click alike.
  - (`snapRoomWalls`, `snapRoomWallsResize`, `ROOM_WALL_SNAP_THRESHOLD` in `@livehuddle/document`; `armedRoomSnap` in
    the editor's palette-drag-snap.ts.)
- **A Room carries what is in it** (the owner, 2026-11-28: "I want the whole editing experience to be more seamless").
  Dragging a Room, a Corridor or an [Office Pod](#office-pod) (or an arrow-key nudge of one) moves everything that is
  its own with it, as one change and one undo, live as it goes:
  - **what stands inside it**: every element whose box's centre lies on its floor (a room's or a corridor's floor
    inside its walls, turned with it; a pod's box), a room or pod standing inside it included, with what is theirs;
  - **what hangs on its walls**: a wall piece ([Wall pieces](wall-pieces.md)) on one of its walls whose centre is on
    no floor (hung on the outside of a wall, or in a back wall's band), and its Doors and Windows as before
    ([Room Builder](room-builder.md) "It rides its room");
  - **its signs**: a Room Sign on one of its walls rides its room even when it hangs outside, over a corridor's floor.
  - **Not carried**: a **locked** element stays where it is ([Element locking](../008-canvas/element-locking.md)), and
    a piece that only overlaps the edge (its centre outside the floor) stays put. Carried pieces keep their place on
    their walls: they are moved, never snapped onto another wall as a dragged wall piece is. What rides is worked out
    as the press starts, never stored (`withCarriedContents` in `@livehuddle/document`).
  - **A copy brings them too** (the owner, 2026-11-28): duplicating a Room, a Corridor or an Office Pod (Duplicate,
    Cmd-D, a Shift-drag, or Copy and Paste) copies what it carries with it, the same set a move takes (what stands
    inside it, what hangs on its walls, its signs, its Doors and Windows; never a locked piece), each at the same place
    in the copy, in the same one change and one undo ([Canvas and palette](../008-canvas/canvas-and-palette.md)
    "Duplicate"). Only the room's copy is selected after a Duplicate; a paste selects the pasted rooms and whatever
    else was copied, not their contents. A Cut takes only what it deletes (the room), so the contents it leaves
    behind are never pasted a second time.
- **Furniture stays inside its room** (the owner, 2026-11-28: furniture could be nudged or dragged into a wall). A
  piece of furniture (what snaps to walls: [3D view](../008-canvas/3d-view.md) "Furniture snaps to walls") let go
  after a drag, or nudged with the arrow keys, with its centre on a rectangular Room's floor is kept clear of that
  room's walls: where its model's footprint (where its 3D model stands; its box for a piece with none) crosses a wall's
  inner face, it moves back in until it is flush. A piece with a known back (a Bar, a Kitchen Counter: 3d-engine.md
  "A model's back is known") is measured by its model's back, so one snapped flush on a wall stays exactly there.
  Mid-drag it follows the pointer freely (no jump); it settles once, on release, as part of the same change and undo.
  A piece wider or deeper than the floor is left as it is on that axis. Free-standing pieces outside rooms, pieces in
  a turned Room, a Room Builder room or a Corridor, and anything moved with Cmd or Ctrl held (placed freely) are left
  where they land (`keepInRooms` in `apps/editor/lib/space-3d/room-clamp.ts`).
- **A Room turns** (Work Tracker 1454). The element menu's Rotation turns any Room, a box or a Room Builder room,
  about its centre at any angle, as a [Corridor](corridor.md) turns, and everything its walls do turns with it:
  - **its walls block walking along their turned lines**: a character bumps into the wall where it is drawn, slides
    along it, and walks through an open Door in it (`roomWalls` in `@livehuddle/avatar` turns them by the room's
    `rotation` about its centre, so the walk, the Doors, the 3D view and the Receptionist all read the same lines);
  - **its Doors and Windows turn with it**: each keeps its place along its wall and turns to the wall's new angle, so
    its opening still cuts the wall where it is drawn, in the same Undo step as the turn (`doorsFollowRooms`); a Door
    dropped or slid onto a turned room's wall snaps onto the turned wall;
  - **its call is its turned floor**: someone is in the room when their feet are on the floor as drawn
    ([Meeting rooms and the stage](../012-collaboration/meeting-rooms-and-stage.md)).
  - **what wanders or plays in it keeps to its turned floor** (Work Tracker 1473): the office dog of a Pet Bed in it
    ([Workday pieces](workday-pieces.md#pet-bed-and-its-dog)) and the Receptionist whose pad stands in it
    ([Receptionist](../008-canvas/receptionist.md)) pick their spots inside its walls as drawn, and a Jukebox in it
    ([Social pieces](social-pieces.md)) is heard by whoever stands on its floor as drawn. The same holds for a Room
    Builder room's outline. All read one floor polygon (`roomFloorPolygon` in `@livehuddle/document`), worked out once
    per board change; an upright box room keeps its box.
  - A turned room shares walls by its walls, not its box: it is left out of the wall-to-wall snap (moving it, or a
    room beside it, snaps edges only) and a duplicate of it stands a gap away rather than on its wall. On Grass a
    turned room has no roof in the 3D view ([3D view](../008-canvas/3d-view.md)).

### Room presets

The Room tile opens rooms of different shapes and sizes to start from, the way the Card tile opens its presets
([Card presets](card.md#card-presets)): on the Toolbar strip and in the Rooms flyout it is an opener whose side panel
lists them, one card each, and each places, drags and previews as the Room tile did (dropped at its own size, lining up
with its neighbours). Every preset is an ordinary, empty Room (`shape: 'room'`): the room and its Door arrive in one
change (one undo), to furnish as you like (the owner, 2026-11-18: "I also didn't want the room types in the palette to
be fully furnished, but different shapes and sizes of rooms, like maybe I wanted a hexagon shaped room"; a furnished
Office, Boardroom, Open Plan, Kitchen, Lounge and Meeting Booth came before). Nothing about the preset is stored on the
room but the Glass Room's walls: a placed one is moved, resized, renamed and recoloured like any room.

| Preset          | Variant      | Shape                                                     | Size       | Tile name       | Door                    |
| --------------- | ------------ | --------------------------------------------------------- | ---------- | --------------- | ----------------------- |
| Small Room      | (none)       | A rectangle with its back wall standing up                | 480 × 320  | Room            | The front wall's middle |
| Room            | `medium`     | A rectangle, roomy enough to furnish without crowding     | 640 × 440  | Room            | The front wall's middle |
| Large Room      | `large`      | A big rectangle                                           | 960 × 640  | Large Room      | The front wall's middle |
| Long Room       | `long`       | A long, narrow rectangle                                  | 1080 × 400 | Long Room       | The front wall's middle |
| L-Shaped Room   | `l-shape`    | An L: a wide floor along the top, a wing down the left    | 880 × 640  | L-Shaped Room   | The wing's front wall   |
| Hexagon Room    | `hexagon`    | Six walls, flat top and bottom, pointed at its sides      | 680 × 560  | Hexagon Room    | The front wall          |
| Octagon Room    | `octagon`    | An octagon, every wall the same length                    | 600 × 600  | Octagon Room    | The front wall          |
| Cut Corner Room | `cut-corner` | A rectangle with its front right corner cut at 45 degrees | 720 × 520  | Cut Corner Room | The cut corner's wall   |
| Glass Room      | `glass`      | A rectangle with [glass walls](#glass-walls)              | 640 × 440  | Glass Room      | The front wall's middle |

- The rectangles are rectangular Rooms with a back wall face. The shaped ones (L-Shaped, Hexagon,
  Octagon, Cut Corner) are [custom rooms](room-builder.md#the-custom-room): their walls along a stored `roomOutline`,
  aspect locked so their angled walls keep their angle, their name inside their walls: at the top left where the floor
  reaches it (the L, the Cut Corner), else centred along the top (the Hexagon, the Octagon). A room drawn with the Room
  Builder places its name the same way.
- Each comes with one [Door](room-builder.md#door), where the table says, snapped onto that wall as every Door is, in
  the room's stroke: one change, one undo, both selected
  ([Placing selects every piece](#placing-selects-every-piece)).
- The Glass Room is the one preset that stores something: its walls are glass (`variant: 'glass'`, below), the room's
  own wall style, which stays when the room is moved or resized. Any room can be glass from its menu.
- The [Restroom](office-amenities.md#the-restroom-preset) stays in **Home**'s **Bathroom** group with the restroom pieces it brings.
- For a passage between rooms there is the [Corridor](corridor.md), its own piece beside the Room.

### Glass walls

A room whose walls are glass: you see who is in the meeting without walking in, and it is still a meeting room.
Work Tracker #539.

- **A room's wall style**, stored as the room's `variant` (the general field [Door types](room-builder.md#door-types)
  use): absent is **Solid**, the walls every room had; `glass` is **Glass**. Any room takes it: a rectangle, a preset,
  a room drawn with the [Room Builder](room-builder.md). A value a room does not take draws as Solid, so an older
  client reading a glass room sees a solid one, and a newer client reading an old room sees what it always did.
- **Where it is set**: the Room tile's **Glass Room** preset arrives glass, and every room's element menu has a
  **Walls** section (its glyph a run of bricks, `WallsMenuGlyph`, its own beside the Room section's wrench) with two
  large tiles, **Solid** and **Glass**, each a picture of that wall with its name under it, side by side
  (a selection of several rooms sets them all; other kinds
  are left alone; one undoable change, `Element · Changed · Room`). Editors only: a Participant's short menu has no
  Walls section, and the participant content rule keeps a room's `variant` as stored.
- **Drawn see-through**: the walls keep their place and thickness (ROOM_WALL along the same centre line), but are
  panes, not plaster: a faint wash of the stroke across the wall's band, with the room's floor and the canvas behind
  showing through it, a thin pane line along the middle and a mullion across the band about every 64 canvas px. A
  rectangle's back wall face is a tall pane of the same wash with two diagonal glints, so its name plate still reads
  on it. Light paper and dark paper draw it from the room's own stroke and floor, the glints white, fainter on dark
  (DEFAULTS.md D229). A Door or a Window on a glass wall draws as on any wall.
- **Who is inside shows**: every character is drawn above the board, so the people in any room are on screen to
  everyone; a glass room adds that its walls no longer read as closed, so a meeting in progress is seen, table, screen
  and people, from the corridor. The equaliser bars over talkers already show through every wall
  ([Meeting rooms and the stage](../012-collaboration/meeting-rooms-and-stage.md)).
- **Everything else is a room's**: the walls block walking exactly as solid ones do (the same collision lines, the
  same reach and slide, cut only where an open Door stands), the path finder routes round them unchanged, and the
  room is **a call of its own**: nobody outside hears anyone inside, however close to the glass, and the server's
  hearing check treats it as any room. Glass is seen through, never heard through.
- **Export** draws glass walls as the canvas does.

### Wall paint and wallpaper

A solid room's walls take a paint colour and a wallpaper (the owner, 2026-11-30: "Would be nice to be able to choose
the room wall style as well beyond solid glass, for example solid might have paint colours or a few wallpaper styles").

- **Stored as two optional fields on the room**: `wallPaint`, a paint's id, and `wallpaper`, a wallpaper's id. Absent
  is today's look: the **Default** paint (the plaster every room had) and **None** for wallpaper, so an older room
  draws exactly as before. A value the room does not know draws as absent, so an older client reading a painted room
  sees plaster and nothing breaks. Neither field is ever stored as its default.
- **The paints**, in order: **Default** (the plaster, `#ddd3c3`), **Chalk**, **Sage**, **Sky**, **Blush**, **Ochre**,
  **Slate** and **Navy**.
- **The wallpapers**: **None**, **Stripes** (soft vertical bands), **Damask** (a small repeating lozenge motif),
  **Wood Panel** (tall planks with a fine grain) and **Brick** (offset rows with pale mortar). Each is drawn
  as light and shade over the paint, as a floor type is over the floor's colour, so every wallpaper works in every
  paint, on light and dark paper.
- **Glass ignores them**: a glass room draws its panes whatever it stores, and keeps the fields, so switching back to
  Solid brings its paint and wallpaper back.
- **Where it is set**: the **Walls** section of the room's settings. Under the Solid and Glass tiles, while Solid is
  chosen, a **Paint** row of the colour swatches every colour picker draws (the chosen one named beside the heading)
  and a **Wallpaper** row of large picture tiles, one per wallpaper, each a corner of a room papered in the room's
  paint with its name under it. With Glass chosen neither row shows. A selection of several rooms sets them all;
  other kinds are left alone; one undoable change, `Element · Changed · Room`. Editors only, as Walls: a
  Participant's short menu has no Walls section, and the participant content rule keeps both fields as stored.
- **Drawn the same everywhere**: on the canvas and in export, a rectangular room's back wall face (the inner face the
  plan shows standing up) takes the paint and the wallpaper's pattern, the tops of the walls staying plaster; a room
  drawn with the [Room Builder](room-builder.md) has no face in the plan, so its walls' edge lines take the paint. In
  the 3D view every wall of the room is painted on its inside face (the outside stays plaster) and papered there, the
  pattern fixed in canvas px whatever the room's size. A stretch of wall two rooms share stands once, each room's paint
  and wallpaper on its own side of it (the owner, 2026-11-30: "I set stripes but don't see any stripes"). In 3D a
  wallpaper's light and shade are stronger than on the plan, so the pattern still reads lit and at a distance.

### Floors

A room's floor is chosen like its walls (the owner, 2026-11-18: "I want to be able to edit the floor type and color
styles of rooms, like Carpet, Tiles, Floorboards etc, like I can edit the walls in the context menu").

- **A room's floor type**, stored as the room's `floor`: absent is **Floorboards**, the boards every room had; the
  others are **Tiles** (square tiles with pale grout), **Carpet** (a soft woven fleck), **Stone** (large flags laid in
  offset rows) and **Concrete** (wide poured panels with a faint seam). A value it does not know draws as
  Floorboards, so an older client reading a carpeted room sees boards and nothing breaks. Any room takes it: a
  rectangle, a preset, a glass room, a room drawn with the [Room Builder](room-builder.md).
- **The floor's colour** is the room's fill, as before: the pattern is drawn over it in light and shade, so every
  type works in every colour, on light and dark paper.
- **Where it is set**: every room's element menu has a **Floor** section after **Walls**, its glyph a square of
  boards: five large tiles, one per type, each a picture of that floor in the room's colour with its name under it
  (owner, 2026-11-27: "Make the floor type items larger so I can actually see them"), three to a page in a paged
  carousel (the workbench's `PagedCarousel`, as livedocuments' Page Design picker pages its designs: arrows and page
  dots, swipe on touch), opening on the page that holds the room's type; and under them the **floor
  colours** that suit floors: Oak, Walnut, Ash, Cream, Slate, Charcoal, Sage, Navy and Berry (each sets the room's
  fill, the one shown as chosen when it matches), a row of the colour swatches every colour picker draws, each named
  on hover and the chosen one named beside the Colour heading. A selection of several rooms sets them all; other kinds are left
  alone; one undoable change, `Element · Changed · Room`. Editors only, as Walls.
- **Drawn the same everywhere**: the canvas, the 3D view (it is the floor) and export draw it, from one pattern
  description, its seams fixed in canvas px whatever the room's size, never scaled with the room.

## Meeting Table

A table with six chairs round it, every seat facing the table.

- Drawn upright from the room's camera: two chairs beyond the table (their sitters face you), two in front (their
  backs to you), one at each end in profile, and the table top between them with its front edge toward you.
- **Six seats.** A character walking into it sits on the seat **nearest the click** (by keys, nearest where it
  arrived; [Chair](chair.md) "Which seat"), facing the table: the
  far chairs face down, the near chairs up, the left end right, the right end left. A seat takes one sitter, as
  any chair does: a taken seat is skipped for the nearest free one, and a full table stops you beside it
  ([Chair](chair.md) "Sitting").
- Who is sitting is presence, as for every seat: the table rings each taken chair in its sitter's colour
  (which seat rides their presence, `seat.index`) and names the sitters in a pill above it ([Chair](chair.md)
  "Occupancy is presence").
- **It turns** ([Turning furniture](furniture-facing.md)), its chairs with it. From behind it reads the same, each
  sitter now facing the other way. Turned to face left it is a tall table: the two chairs that were beyond sit down its
  right facing left, the two in front down its left facing right, and the end chairs at its top and its foot.
  Aspect locked. Default 232 × 168.

### Long Table

The Meeting Table's `long` type (`variant: 'long'`, the stored type field doors and rugs use): a boardroom table drawn to
its width, the Boardroom preset's table.

- **Its own tile**, **Long Table**, stands beside the Meeting Table in **Office**'s **Desks** group (and in Search), with a long table's
  glyph (a long top with four chairs a side): it places, drags and previews as the Meeting Table's tile does, at the
  Long Table's own size, dropped at its own size like every placed piece. It is the same `meeting-table` element with
  `variant: 'long'`, so its telemetry is the Meeting Table's (`Element · Added · Meeting-table`).

- Its top runs the box's width less 40 px each end, the same 168 px deep drawing as the Meeting Table's. Chairs stand
  along both sides, as many as fit at 60 px apart between 86 px in from each end (seats per side: the room left over
  divided by 60, plus one), spaced evenly, and one chair at each end in profile. At 560 wide, seven a side and two
  ends: **sixteen seats**.
- Every seat sits as the Meeting Table's do: the far side faces down, the near side up, the ends inward; nearest free
  seat, one sitter each, rings and the sitters' pill (`@livehuddle/avatar/seats`, `longTableGrid`).
- Not aspect locked: dragged wider it takes more chairs, narrower fewer (never under two a side). Dragged shorter
  with people sitting at it, those on the chairs that remain stay seated and those on the chairs it loses (the far
  end of each side) stand up beside it ([A table that loses seats](chair.md#a-table-that-loses-seats)). Its drawing keeps its
  proportions; a box of other proportions is drawn as wide as that depth allows. Default 560 × 168.
- **Turned** ([Turning furniture](furniture-facing.md)), it turns as the Meeting Table does, at its own length: from
  behind it reads the same with every chair a half turn round; on its side it is a tall table, its length down the box,
  the far row's chairs in profile down its right, the near row's down its left, the left end's chair at its top and the
  right end's at its foot. Its side chairs keep their places along it, drawn a little closer as the Meeting Table's are
  on its side.

## Plant, Bookshelf

Scenery that **blocks**: a character walks round them, not through.

- **Plant**: a potted plant, leaves above a pot. Default 56 × 88. Its **footprint** (the pot, at the bottom of the
  drawing) blocks.
- **Bookshelf**: shelves of coloured book spines. Default 120 × 132. Its footprint (the bottom quarter, full width)
  blocks, so it stands against a wall and you walk along in front of it. Turned to face left it is narrow and long, its
  books end on down its left and its base blocking along its length; from behind, its plain back's boards.
- A footprint blocks as a fence round its edge does (same reach, same slide). It is solid: a character inside one
  walks out of it and never deeper in ([Fence](fence.md#blocking)). The upper part of the drawing never blocks: it is
  what stands up from the floor, and a character in front of it is drawn in front of it.
- Neither is a destination: walking up to one does not ring it.

## Water Cooler, Coffee Machine

Walk up to one and your character **gets a drink**.

- **Water Cooler**: a blue water bottle on a white cooler with a tap. Default 56 × 112.
- **Coffee Machine**: a coffee machine with a carafe, on a little counter. Default 72 × 96.
- **Turned**: the cooler shows its vent from behind and, facing left, its taps and drip tray down its left; the coffee
  machine shows its vents from behind and, facing left, its screen and carafe down its left, its mug at the near end.
- **Solid** (the owner, 2026-11-18: "don't let me walk through objects like bars, cabinets and fridges"): a Water
  Cooler, Coffee Machine, Drinks Cabinet and Drinks Fridge block walking with their body, from just under the top of
  the box down to a strip at its front, about 32 canvas px deep at the placed size (the walking grid's step plus a
  character's reach), where you stand to take a drink: a walk to the machine always ends on it. So you walk round
  them and up to them, never through.
- **Using it**: walking a character onto it (the same arrival as a chair or a portal) gives it a cup, **water** or
  **coffee**, held in its hand for **60 seconds**. Every 8 seconds it takes a sip (the arm lifts the cup for a
  moment). A coffee steams. Using it again, or the other machine, swaps or refreshes the cup. Sitting keeps the
  cup: coffee at your desk.
- The machine **answers** on your screen: bubbles rise in the cooler's bottle, the coffee machine drips into the
  carafe, for a second and a half, on the drawing its facing shows: the bubbles from every side, the drip wherever the
  carafe shows (not from behind).
- **Everyone sees your cup**: what you hold rides your avatar presence (`holding: 'water' | 'coffee'`), like
  sitting. Nothing is written to the document; leaving the mode puts the cup down.
- Neither blocks, so you can walk right up to it; standing on it is standing in front of it.

## Rug

A floor rug: an oval with a border, in the element's fill. Decoration that never blocks and is never a destination;
placed **behind everything** like a room, so it lies on the floor under the furniture. Rooms and rugs paint as
backdrops, the larger first, however they arrive (placed, drawn to size, pasted, written by an agent): a rug lies on its
room's floor, and a room never covers what stands in it. Default 200 × 120. Turned, it is the same flat pattern from
behind and lies the other way round on its side, its box's sides swapped.

### Rug types

The Rug tile opens eight rugs, as the Room tile opens its presets: shapes, sizes and patterns to dress a floor with. A
rug's type is stored in `variant` (the field the [Door types](room-builder.md#door-types) use), so it keeps its pattern
when moved, resized or recoloured; absent is the Oval, and a value a rug does not take draws as the Oval.

| Type     | `variant`  | Shape and pattern                                                         | Size      |
| -------- | ---------- | ------------------------------------------------------------------------- | --------- |
| Oval     | (none)     | An oval with rings (the rug as it always was)                             | 200 × 120 |
| Round    | `round`    | A circle with a braided border and rings to the middle                    | 160 × 160 |
| Bordered | `bordered` | A rectangle with a wide border band and a plain field                     | 240 × 160 |
| Runner   | `runner`   | A long narrow rug with banded ends and a fringe, for a hall or a corridor | 320 × 88  |
| Striped  | `striped`  | A rectangle in bold stripes across it                                     | 220 × 150 |
| Persian  | `persian`  | A rectangle with a medallion, corner spandrels, a double border, a fringe | 260 × 170 |
| Kilim    | `kilim`    | A rectangle in rows of stepped diamonds                                   | 240 × 150 |
| Doormat  | `doormat`  | A small mat with a coir weave, for a doorway                              | 120 × 72  |

- **Drawn to its size**, every type but the Oval: its border bands and pattern keep their thickness however big the
  rug, and stripes, rows and diamonds repeat to fill it rather than stretch (the Oval keeps its drawing, scaled, as
  before). The pattern is woven in the rug's own fill: tints of its stroke and a light sheen over the fill, so a
  recoloured rug keeps its pattern, and a rug on dark paper (its deep fill) reads as well as on light.
- A Round rug is aspect locked (it stays a circle); the others take any box.
- Export draws each type as the canvas does.

### A piece's type

A placed Door, Rug, Corridor, Meeting Table, Tree, Screen or Poster changes its type in place, from the element menu, without
being replaced: a Door into a Double Door, an Oval rug into a Persian, a Straight corridor into a Corner, a Meeting
Table into a Long Table and back (Work Tracker 628), an Oak into a Pine ([Tree species](#tree-species)), a Medium
Screen into a Cinema ([Screen sizes](screen-and-room-sign.md#sizes)), a Medium Portrait poster into a Large Landscape
([Poster sizes](poster.md#sizes)).

- **Where**: the element menu's Tools has a **Type** section (its glyph two passing arrows, `TypeMenuGlyph`: one piece swapped for another of its kind) for a `door`, a
  `rug`, a `corridor`, a `meeting-table`, a `tree`, a `screen` and a `poster`: one tile per type, in the palette's order, each with
  the glyph and name its palette card has (Door, Double Door, Sliding Door, Revolving Door; Oval, Round, Bordered,
  Runner, Striped, Persian, Kilim, Doormat; Straight, Corner, T-Junction, Crossroads; Meeting Table, Long Table; Oak,
  Pine, Birch, Palm, Cherry Blossom, Autumn Maple, Willow; Monitor, Small, Medium, Large, Cinema; Small, Medium and Large Portrait, Landscape and Square). A wall piece (a
  Screen, a Poster) keeps its back on its wall as it changes size. The piece's type is the pressed
  tile. Editors only: a Participant's and a Viewer's short menu has no Type section, and the participant content rule
  keeps a piece's `variant` as stored.
- **What changes**: the type (`variant`; the kind's first type clears it, as its plain tile places it), the box, which
  takes the new type's own size (the size its palette card places, DEFAULTS.md D234) turned to the piece's facing when
  it turns (a rug, a table), centred where the old box was, and whether it is aspect locked, as placing that type
  sets it (a Round rug stays a circle, a Long Table takes any width).
- **What stays**: everything else, the piece's id, name, colours, facing, rotation (a corridor's turn, a door's angle on
  its wall), lock, layer and group. A Door keeps its centre and angle, so it stays on its wall and keeps cutting it. A
  table's sitters are presence: someone on a seat the new type still has stays in it, carried to its new spot, and
  someone on a seat it no longer has stands up beside the table, as when a Long Table is dragged shorter
  ([A table that loses seats](chair.md#a-table-that-loses-seats), Work Tracker 831).
- **A Door stays inside its wall**: on a wall, a wider type slides along it just far enough to clear the wall's ends
  (`snapDoorToWall`), and a type wider than the whole wall is offered disabled, its hover card **Too Wide for This
  Wall** ("A Double Door is wider than the wall this door stands on. Move the door to a longer wall first.").
- **A selection of several**: right-clicking one piece of a multi-selection opens the selection menu with that
  piece's **Type** section (the menu remembers the piece right-clicked); opened from the selection toolbar's `…`, with
  no piece clicked, it shows the Type of the one retyped kind the selection holds, and none when it mixes two. A pick
  changes every selected piece of that kind; other kinds are left alone (two rugs and a door, Persian: both rugs). Picking
  the type a piece already has changes nothing. One undoable change, `Element · Changed · <Kind>` (`Door`, `Rug`,
  `Corridor`, `Meeting-table`).
- **A Corridor's Doors move to its new walls** (Work Tracker 1453). A new type has different walls (a Straight's two
  runs, a Corner's two bends, a T-Junction's three, a Crossroads' four inside corners), so every Door and Window that
  stood on the corridor's old walls is put on the nearest stretch of its new walls: from its own centre, the nearest
  point of a wall run long enough to hold it, clear of the run's ends, turned to that wall (a Window to face into the
  corridor), and never on top of another Door or Window there (the next nearest run then). One that no run can hold
  (every run is shorter, or taken) is removed, and a notice says so: **"1 Door didn't fit the new corridor's walls and
  was removed."** (or "2 Doors", "1 Window", "1 Door and 1 Window"). The type change, the Doors it moves and the ones it
  removes are one change: one Undo puts the corridor and all its Doors back (`retypeCorridorDoors` in
  `@livehuddle/document`).

## Stage

A raised platform for an all-hands: whoever stands on it is heard by the whole tab
([Meeting rooms and the stage](../012-collaboration/meeting-rooms-and-stage.md#the-stage-part-2-built)).

- **Drawn from the room's camera**: its top in the element's fill (a warm honey wood, deep brown on dark paper) laid
  in boards (faint plank lines with staggered joints), a darker nosing along its front lip, and a front edge 24 px
  tall you see the face of: a stained-wood skirt shaded with the stroke, with a row of warm footlights along it
  ([Venue pieces](venue-pieces.md#the-stronger-stage), Work Tracker #512). [Stage Curtains and a
  Podium](venue-pieces.md#stage-curtains-podium) pair with it.
- **The name** is the element's label, on a plate in the top's fill centred on the front edge, clear of the
  footlights. A new stage is called **Stage**.
- **A floor piece** like a rug: placed behind everything, never blocks, never a destination; a stage on a room's
  floor paints over the floor and under the furniture. Not aspect locked. Default 360 × 140.
- **Standing on it** is having your feet on its top; the front edge is off it.
- **Two settings**, stored on the element: **Who Can Speak** (`stageSpeakers`: `'edit'`, Editors, the default; or
  `'take-part'`, Editors and Participants) and **Show Cameras** (`stageCameras`, off by default). Absent reads as
  the default; anything else makes the element invalid. Set from the element menu's **Stage** section: two tiles,
  **Editors** and **Editors and Participants**, and a **Show Cameras** switch
  ([The stage's way in](../012-collaboration/meeting-rooms-and-stage.md#the-stages-way-in-part-4-built)).

## Office Pod

A booth for two, with a sliding glass door that **closes by itself when both seats are taken**.

- **Drawn from the room's camera** like a small room: a back wall with a window in its face, side walls, a front
  wall with a doorway in its middle, and inside two padded benches facing each other across a little table. The
  door is a glass panel that sits slid behind the right of the front wall while the pod is open.
- **Two seats**, one on each bench, the left sitter facing right and the right sitter facing left. Walking in
  through the doorway sits you on the seat you clicked when it is free, or the free seat nearest the click (by keys,
  the free seat nearest where you came in), by the [Chair](chair.md) rules ("Which seat"): one sitter a seat, a
  taken seat skipped, a full pod stops you beside it. Who sits is presence, never stored, and the
  pod rings each taken bench seat and names its sitters in a pill above it like the meeting table.
- **The door closes when two people sit in it**, and opens the moment either stands up or leaves. Every machine
  works it out from the same presence (both seats held), so everyone sees the same door. It **slides** shut or open
  over 0.6 seconds; under reduced motion it jumps to where it ends.
- **The walls block** walking as a room's do, on all four sides, so the only way in is the doorway; while the door
  is closed the doorway blocks too, and nobody else can walk in. The two inside walk out the moment one stands
  (the door opens for them).
- **It is a call of its own** while calls are on, like a room ([Meeting rooms and the
  stage](../012-collaboration/meeting-rooms-and-stage.md#rooms-are-calls-part-1-built)): the two inside hear each
  other and nobody outside hears them, door open or shut. A pod in a room is the innermost call, so it is private
  from the room around it.
- **It turns**, and its walls, doorway, door, floor and seats turn with it: the doorway is always in the wall its front
  faces. From behind the doorway is in the far wall, through its face, the benches swapped and the window wall nearest
  you; turned to face left the doorway is down its left wall (the right wall facing right), the far wall's face along
  its top and the benches across it, one under the far wall facing you and one against the near wall, its back to you.
  The door slides behind the wall beside the doorway, and the strip where you knock is outside the doorway wherever it
  faces. Aspect locked. Default 176 × 144.
- A call for one is the [Phone Booth](workday-pieces.md#phone-booth): one seat, no invite, a call of its own that
  shows Busy.

## Bar, Bar Stool

- **Bar**: a long counter with a dark top, bottles and glasses on a back shelf behind it, and a foot rail along its
  front. Default 240 × 120. Its **footprint** (the counter, the lower half, full width) blocks, so people stand at it
  and walk round its ends.
- **Bar Stool**: a round padded seat on a tall stem, with a foot ring. **One seat**, its sitter facing up the canvas
  (their back to you, toward a bar placed above the stools). Seat rules as the [Chair](chair.md): walk onto it to sit,
  one sitter, a ring in the sitter's colour and their name above it. It reads the same from every side, so it keeps its
  one drawing and turning it turns its sitter (Up, toward a bar above it, is its default). Aspect locked. Default 44 × 64. A stool tucked under the counter seats its sitter in the counter's footprint;
  standing up there, the character walks out of the counter toward its nearer side, never deeper in, so it is never
  stuck in the bar ([Fence](fence.md#blocking)).
- **The bar turns**: from behind, the bartender's side, its counter beyond with glasses under it and the back shelf
  nearest you, its bottles' necks over its top, the counter blocking; turned to face left it is long and narrow, the
  counter and foot rail down its left (blocking down its length) and the back shelf down its right, its bottles toward
  the counter.
- Neither has a settings `…`; the stool's sitters, like every seat's, are presence.

## Drinks Cabinet, Drinks Fridge

Walk up to one and your character **gets a drink**, as at the [Water Cooler and Coffee
Machine](#water-cooler-coffee-machine).

- **Drinks Cabinet**: a wooden cabinet with glass doors and bottles on its shelves. Walking onto it gives a **juice**
  (an orange cup). Default 88 × 120.
- **Drinks Fridge**: a tall glass-fronted fridge of coloured cans. Walking onto it gives a **soda** (a red cup).
  Default 72 × 128.
- **Turned**, each shows its plain back from behind (the fridge's cooling grille low down) and, facing left, is tall and
  narrow, its front cheated down its left: the cabinet's glass doors and bottles over its drawers, the fridge's glass
  and cans under its lit header.
- The drink is held, sipped and seen by everyone exactly as water or coffee (`holding: 'juice' | 'soda'`), for the
  same minute; it never steams.
- Neither blocks, so you walk right up to one; neither plays an answer.

## Outdoor Plant, Tree

Garden scenery that **blocks** like the [Plant](#plant-bookshelf):

- **Outdoor Plant**: a round leafy shrub in a stone planter, a few flowers in it. Default 72 × 80. Its footprint (the
  planter) blocks.
- **Tree**: a trunk under a full round canopy, a soft shadow on the ground. Default 120 × 160. Its footprint (the
  base of the trunk) blocks, so a character walks round the trunk and passes in front of the canopy; the canopy
  never blocks.
- Neither is a destination.

### Tree species

The owner (2026-11-27): "I want more different species of tree in a submenu on tree, like with rooms". The Tree tile
opens seven trees, as the Room tile opens its presets and the Rug tile its rugs. A tree's species is stored in
`variant` (as a [rug's type](#rug-types)), so it keeps its look when moved, resized or recoloured; absent is the Oak,
the tree as it always was, and a value a tree does not take draws as the Oak. Every species is 120 × 160 with the same
trunk footprint, so a character walks round each the same way, and changes species in place from the element menu's
[Type](#a-pieces-type) section.

| Species        | `variant` | Its drawing and its 3D model                                                               |
| -------------- | --------- | ------------------------------------------------------------------------------------------ |
| Oak            | (none)    | A flared trunk with two boughs under a big round crown of leaf clumps                      |
| Pine           | `pine`    | A straight dark trunk under stacked cone tiers of deep blue-green needles, a pointed top   |
| Birch          | `birch`   | A slim white trunk with dark bark marks, a light airy crown of small yellow-green clumps   |
| Palm           | `palm`    | A tall ringed trunk leaning slightly, a crown of long drooping fronds, coconuts under them |
| Cherry Blossom | `cherry`  | A dark spreading trunk and branches under a wide crown of pink blossom                     |
| Autumn Maple   | `maple`   | A maple's round crown in orange, red and gold, a few leaves fallen round its foot          |
| Willow         | `willow`  | A stout trunk under a domed crown whose curtains of long leaves weep almost to the ground  |

- **3D**: each species is its own smooth model (3d-engine.md "Models"): turned trunks, bent branches, rounded leaf
  clumps, cone tiers, fronds as curved blades; no stacked blocks. Only the trunk blocks a walk, never the crown.
- **The flat drawing** (the palette preview, an export) draws each species in the Oak's style: a soft shadow, its
  trunk, its crown in its own colours. The tile's glyph sketches its silhouette.
- A tree's moment (piece-moments.md) plays for every species: it sways and drops five leaves.

## Garden Path

Stepping stones laid in a gravel strip: a **floor piece** like a [Rug](#rug), placed behind everything, never blocks,
never a destination. Drawn to its size like a room, so a path is stretched to any length without the stones
stretching. Not aspect locked. Default 240 × 64. The gravel takes the element's fill (a warm sand when unstyled).

- **Laid by hand** (furniture-art-style.md): each stone is a flagstone with its own irregular, rounded outline, lit
  from above like every piece and sitting on a soft shadow; the gravel is speckled with light and shadow and edged with
  a darker line, so the path reads as stone on gravel rather than shapes on a strip (the owner, 2026-11-17: "they look
  too amateur"). The specks are one shape a tone, capped at 900 however long the path.
- **Whole stones only.** The stones run along the longer side, the same size however long the path, spaced evenly
  between two insets: every stone stays at least 0.7 of the path's width in from each end, so the first and last are
  whole and the rounded ends are bare gravel. A path too short for two holds one stone in its middle. However the
  path is stretched, no stone is ever cut by its own edge. **Rotate Left** and **Rotate Right** (and **R** /
  **Shift+R**) turn it a quarter about its middle, its length and width swapping, so a path runs the other way in one
  press, as a [Fence](fence.md) does (QA 2026-11-29).
- **Round when about square.** A path whose longer side is at most 1.25 times its shorter is a **plaza**: a round
  paved patch filling its box, a kerb round the rim, a ring of flagstone setts inside it and an open middle for a fountain or a
  statue. Placed where paths meet, a small one reads as a junction; a large one is a square to gather in.
- **Joining paths.** A path that meets another ends under it: its rounded end lies on the other's gravel (the
  other path or plaza drawn over it), and its stones, kept back from its end, stop at the other's edge, so a junction
  never shows one path's stones under another's. Paths never cross: where two would, a plaza is the junction.
- **Nothing on the stones.** In a template no piece stands on a path's stones and no path runs under a piece, a
  plaza's open middle aside (the template guard test).

## Grass

A patch of lawn: a **floor piece** like a [Rug](#rug) and the [Garden Path](#garden-path), placed behind everything,
never blocks, never a destination. Drawn to its size like a room, so it is stretched to any width and height: a soft
rounded green area of fine turf: short blades in two tones and soft patches of lush and thick grass, each a pattern
tile, with the light falling across it (brighter at its far edge, deeper toward you) and a darker rim, so it reads as
a lawn rather than a field of tufts (the owner, 2026-11-17). A large lawn looks the same close up as a small one and
costs the same to draw (no per-blade drawing that grows with its size, no filters). Not aspect locked.
Default 240 × 160. The lawn takes the element's fill (a fresh green when unstyled, a deep green on dark paper).

## Garden Fence

A low white picket fence: a short run of pointed pickets on two rails, drawn to its size along its longer side like
the [Fence](fence.md). It **blocks walking exactly as a Fence does** (the same line along its run, the same reach and
slide), so a garden fence and a fence join up into one barrier. Not aspect locked. Default 200 × 28. Unstyled it is
white with the theme's stroke round each picket.

## Share roles

- **Editor**: places, moves, renames, recolours and deletes every piece, a room's Doors included; sets an older
  room's built-in doorway and a stage's Who Can
  Speak and Show Cameras.
- **Participant**: has no palette, so it places none; walks, sits and drinks like everyone.
- **Viewer**: walks, sits and drinks like everyone (all of it is presence, which a Viewer has).

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · <Kind>` (`Room`, `Meeting-table`, `Plant`, `Bookshelf`, `Water-cooler`,
  `Coffee-machine`, `Rug`, `Stage`, `Office-pod`, `Bar`, `Bar-stool`, `Drinks-cabinet`, `Drinks-fridge`,
  `Outdoor-plant`, `Tree`, `Garden-path`, `Grass`, `Garden-fence`: a hyphenated kind keeps its hyphen, as every element's
  token does).
- A room's doorway or its walls (Solid, Glass) changed: `Element · Changed · Room`; a stage's Who Can Speak or Show Cameras: `Element · Changed ·
Stage`.
- Getting a drink: `Canvas · Used · WaterCooler`, `CoffeeMachine`, `DrinksCabinet` or `DrinksFridge`. Never who, never
  how often in a session.

## Not in scope

- Doors that open and close, or that lock, on a Room (the Office Pod's door is the one door that moves, and only by
  who sits in it).
- Seasons beyond December's snow (day and night and the weather are [Sky, light and weather](../008-canvas/sky-and-weather.md)).
- Light switches or sound (a [Window](room-builder.md#window)'s patch of light on the floor is fixed).
- Glass that damps sound or lets it through, frosted or tinted glass, and glass Corridors.
- Tables of other sizes (a four- or eight-seater). Chairs round any table do this today.
- Anyone else using your drink, handing a cup over, or drinks that run out.
