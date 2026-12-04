# Turning furniture

Status: **approved** (owner, 2026-11-07). Every piece of furniture with a front can face four ways, and turning it
turns everything about it: its drawing, its seats and the way its sitters face, what blocks walking, and its live
face. The selection toolbar's **Rotate Left** and **Rotate Right**, **R** and **Shift+R**, the facing tiles in a placed
piece's menu section and the Rotate commands in Search turn it; **Space** turns a piece while it is being placed. The
toolbar's Rotate buttons went on 2026-11-27 (owner: "remove rotation") and came back on 2026-11-29 as quarter turns of
a piece that turns (owner: "rotating is annoying atm, I have to go into a menu and then sub menu";
[Selection popover](../008-canvas/canvas-and-palette.md#selection-popover)). The tiles read **Down**, **Left**, **Up**
and **Right**.

## Why

A Space is built along walls. A sofa against the left wall should face right into the room, and a bank of lockers on
a side wall should face across it rather than at the wall behind it. Until now only a chair, a desk and a sofa took a
facing, and only from the element menu; everything else faced the reader, and turning it with the ordinary rotation
spun the drawing on its side: legs in the air, a sitter facing the wrong way, a footprint that still blocked where the
piece used to stand.

## The camera

Every piece is drawn from **one camera**: the room's, looking down at the canvas from the front at about forty-five
degrees, the camera the Avatar-mode characters are drawn from. From it you see the tops of seats, desks and counters,
and the front face of anything that faces you; **gravity always points down the screen**, so legs stand on the
ground below the piece and its shadow falls under it. Turning a piece **never rotates its drawing**: each facing has
a drawing of its own.

| Facing        | Its front faces | What the room sees                                            |
| ------------- | --------------- | ------------------------------------------------------------- |
| Down (`'n'`)  | down the canvas | the **front**: the face a person uses, toward you             |
| Up (`'s'`)    | up the canvas   | the **back**: its back panel nearest you, the top beyond it   |
| Left (`'e'`)  | left            | the **side**: its depth across the canvas, its length down it |
| Right (`'w'`) | right           | the side, mirrored                                            |

- **`ShapeElement.chairFacing`** stores the facing for every piece that turns: `'n' | 'e' | 's' | 'w'`, where the
  piece's back is. The name is the chair's, where the field began; it is kept so stored documents and the API read
  unchanged. Absent means the piece's default facing (Down for all but the Desk, Standing Desk and Hot Desk, which
  are placed with their sitter facing up at the screen, as before).
- **A side view keeps the piece's footprint honest.** A bank of lockers turned to face left is narrow and long: its
  depth across the canvas, its four doors one above the other down it, its plinth at the foot. A sofa on its side is
  tall, its two cushions one above the other.
- A piece whose drawing reads the same from every side but whose seat has a direction (the **Bar Stool**) keeps its
  one drawing and turns its sitter.

## What turns

Every piece below takes a facing: its tile in the palette, its piece on the canvas, its seats and its footprint.

| Group                | Pieces                                                                                                                      |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Seats                | Chair, Desk, Sofa, Meeting Table, Bench, Picnic Table, Hammock, Bean Bag, Reading Nook                                      |
| The pod and the bar  | Office Pod, Bar, Bar Stool, Drinks Cabinet, Drinks Fridge                                                                   |
| Office               | Bookshelf, Printer, Copier, Lockers, Reception Desk, Hot Desk, Standing Desk, Phone Booth                                   |
| Kitchen              | Water Cooler, Coffee Machine, Vending Machine, Kitchen Counter, Kitchen Sink, Fridge, Microwave, Kettle                     |
| Restroom             | Toilet Cubicle, Washbasin                                                                                                   |
| Care                 | Bed (every type, the Hospital Bed among them), Bedside Cabinet, Privacy Curtain, Wheelchair ([Care pieces](care-pieces.md)) |
| Play and rest        | Ping-Pong Table, Pool Table, Foosball Table, Jukebox, Arcade Machine, Fireplace, Nap Pod, Treadmill, Weight Bench           |
| Lounge               | Fish Tank ([Fish Tank](fish-tank.md): its stand's doors and strip light are its front)                                      |
| Venue and wayfinding | Podium, Car Park, Bike Rack, Stairs, Suggestion Box, Rug, Road ([Road](road.md): turns as the Rug does)                     |

A Screen of type [TV](screen-and-room-sign.md#tv) also turns, as the Rug does (its box's sides swap about its middle),
though no other Screen does: the rest hang on their wall.

**What does not turn**, and shows no Rotate buttons:

- **Pieces that read the same from every side**: Plant, Outdoor Plant, Tree, Campfire, Fountain, Garden Umbrella,
  Pillar, Column, Umbrella Stand, Coat Rack, Pet Bed, Floor Lamp, Table Lamp, Desk Lamp, Drip Stand.
- **Pieces that hang on the back wall**, the one wall the camera sees face on: Notice Board, Clock, Dartboard,
  Calendar Wall, Team Photo Wall, Hand Dryer, Stage Curtains and the Elevator. On a side wall they would be seen edge
  on, their faces gone.
- **Signs read face on**: the Directory and the Signpost.
- **Not yet turned, though they have a front** (audited 2026-11-30): the Bus Stop and the Food Truck, which need a
  back and a side drawing of their own first (and a bus already pulls in along whichever road a stop stands beside),
  and the Easel Whiteboard, whose board is drawn on and would be seen edge on ([Whiteboard](whiteboard.md)). The
  Chess Table and the Team Garden read the same from either long side.
- **Pieces drawn to their size** keep their own controls: a Room's doorway, a Door's wall, a Fence's and Garden
  Fence's rotation, and the Stage, Grass, Garden Path, Pond and Swimming Pool, which are stretched rather than turned.

## A turn

A turn is a quarter turn clockwise (**Rotate Right**: Down, Left, Up, Right, Down) or anticlockwise (**Rotate
Left**), or a facing picked outright from the toolbar's Facing dial. A Corridor turns a quarter from the same buttons and keys,
by its Rotation rather than a facing ([Corridor](corridor.md), "It turns"; `quarterTurn` in
`apps/editor/lib/quarter-turn.ts`).

- **The piece keeps its centre and its scale**; its box takes the turned drawing's proportions, so a quarter turn of
  a sofa or a bank of lockers changes its width and height and a chair turns in place.
  In Real 3D the model does not take the side drawing's proportions: it is the front's model turned, at the front's
  size, shrunk only as far as it must to stand inside the turned box, its back on the box's back edge
  ([3D engine](../008-canvas/3d-engine.md) "A turned piece is the same piece, turned").
- **Its seats turn with it.** Each seat sits on the same cushion in every drawing, and its sitter faces the way that
  seat faces once turned: a bench turned to face right seats its two sitters one above the other, facing right. The
  name pill follows the seats.
- **Somebody sitting in it is carried round.** A piece turned (or moved) while somebody sits in it keeps them in
  their seat: their character moves to the seat's new place and faces its new way, and stays seated. A table that
  loses seats as it changes (a Long Table made shorter, or retyped to a Meeting Table) stands up only the people on
  the seats it lost ([A table that loses seats](chair.md#a-table-that-loses-seats)).
- **What blocks turns with it.** A scenery piece's footprint (its base, its plinth, its cabinets) is drawn per facing,
  so the lockers turned onto a side wall block along that wall and no longer across the room.
- **Its live face turns with it** ([Live faces](#live-faces)).
- **One turn is one change**: one undo step, one realtime element change, the same for everyone in the room.

## Turning a placed piece

- **Selection toolbar.** **Rotate Left** and **Rotate Right** on the toolbar, and **R** (Shift+R back), turn a piece
  or every piece in a selection that turns a quarter ([Canvas and palette](../008-canvas/canvas-and-palette.md)
  "Settings and turning"; free rotation stays gone, [not in livehuddle](../002-project-scope/not-in-livehuddle.md#element-looks-layers-opacity-and-rotation)).
  Between them, for one piece, a **Facing** button shows the piece from above turned the way it faces; a press opens
  the facing dial (below) under it, and a pick turns the piece there in one step (the owner, 2026-11-30).
- **Several pieces at once** (QA 2026-11-29: three Pool Tables in a row, each turned where it stood, overlapped one
  another and the wall). The pieces that turn turn as one: each turns a quarter, and its middle swings the same quarter
  about the middle of theirs, so a set keeps its shape (a row of desks becomes a column, a table keeps its chairs
  round it), and turning back puts every piece exactly where it was. One piece turns where it stands; pieces that do
  not turn stay as they are (`turnGroup` in the editor's `lib/quarter-turn.ts`).
- **Not in the settings dialog.** Facing is the toolbar's alone (the owner, 2026-11-30: "Dont show rotation inside
  modals"): no piece's settings dialog has a facing section, so a piece whose only setting was its facing (a Sofa, a
  Fish Tank) has no Settings button and no dialog.
- **The facing dial** (the toolbar's Facing popover): the piece from above in the middle, its front a bold bar
  pointing the way it faces, and a round button on each side (**Face Up**, **Face Left**, **Face Right**, **Face
  Down**), the current one filled. It replaced a row of four arrow tiles (the owner, 2026-11-30: "I hate the way we show
  the rotation"). The dial's ways are the screen's: with the camera turned, **Down** faces the piece down the screen, whichever way that
  is on the plan, and each arrow points where the piece will face (QA 2026-11-29: after a camera turn, Up turned a
  chair sideways; `screenFacings` in `apps/editor/lib/screen-facings.ts`).
- **Command palette.** **Rotate Left** and **Rotate Right** turn the selection, beside the other selection commands.
- **No free rotation.** Furniture has no Rotation category in its menu and no Rotate commands at an angle: a turn is
  the only way round, so a piece is always drawn upright. A rotation stored on a piece before this rule is ignored:
  the piece draws upright at its facing, and its box is unchanged.

## Turning while placing

- **Space** turns the piece being placed a quarter turn clockwise; **Shift+Space** turns it back. The preview under
  the pointer turns as the key is pressed and the piece lands the way it shows.
- It works **with the tile armed** (pressed, the piece following the pointer until a click places it) **and while
  dragging the tile** onto the canvas. A browser's own drag hears no keys, so the tile of a piece that turns is
  carried by the pointer instead: press, move and release over the canvas, exactly as a drag looks and feels, with the
  same preview, the same alignment snap and guides, and the same drop. Released over a panel, the palette or off the
  canvas, it places nothing; **Escape** puts it down. As with a drag, the category's flyout fades while the piece is
  carried, so a release on the canvas under it lands there, and it closes on the release (it stayed faded over the
  canvas until 2026-11-29: the carry ends without the browser's dragend the flyout waited for). On a touch screen the
  tile drags as before and the piece is turned from its menu once placed.
- While a piece is being placed, Space turns it and does nothing else: it neither pans the canvas nor starts editing
  the selected element's label. With nothing being placed Space is the pan key and the label key, as before.
- The turn lasts while the tile stays armed (placing several sofas in a row faces each the same way) and is forgotten
  when the placing ends, so the next placing starts at the piece's default facing.

## Live faces

A piece's moving and pressable parts are drawn on the drawing the facing shows, on its own grid, so they stay on the
piece when it turns:

- **What is on top shows from every side**: a turned Ping-Pong Table plays its game on the turned table, its ends at
  the top and the bottom; a turned Treadmill runs its belt along its length; a Hot Desk's raised name card and a
  Reception Desk's bell sit on the desk top.
- **What is on the front shows where the front shows**: a Fireplace's flames, a Jukebox's lights and an Arcade
  Machine's screen show in the front view and, where the side drawing still shows them, in the side view; from the
  back they are out of sight.
- **A control stays reachable at every facing.** A piece's button (the Jukebox's Play / Mute, the Arcade Machine's
  Insert Coin, the Suggestion Box's Suggest) sits on the turned drawing, and in Avatar mode pressing the piece opens
  or uses it as before.
- **Ping-Pong at a turned table.** On a table turned onto its side the paddles move across the table, so a player
  moves theirs with **A** and **D** or **Arrow Left** and **Arrow Right**, and the pointer's or finger's position
  across the table moves it; those keys are then the paddle's and stand nobody up
  ([Social pieces](social-pieces.md#controls)).

## Share roles

- **Editor**: turns any piece that turns, from the element menu and the command palette, and while placing.
- **Participant**: has no palette and no edit toolbar, so turns nothing; sits in turned pieces like everyone.
- **Viewer**: as the Participant.

## Export and the API

- An export draws each piece at its facing, from the same drawing table the canvas paints.
- The API and agents set `chairFacing` on any piece that turns; on a piece that does not turn it is accepted and
  ignored (the piece draws at its one drawing), as it always was. A facing written without changing the box (an agent setting only the field) draws the turned drawing
  fitted whole and centred in the box it has, and its seats sit on the drawn cushions.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- A turn from the element menu or the command palette: `Element · Changed · <Kind>`, once per change.
- Placing a piece: `Element · Added · <Kind>`, as before, whatever its facing.

## Not in scope

- Turning by anything but a quarter: furniture stands square to the room.
- Wall pieces on side walls, and turning the pieces drawn to their size.
- Turning a piece by Space while moving it on the canvas: its menu section turns a placed piece.
