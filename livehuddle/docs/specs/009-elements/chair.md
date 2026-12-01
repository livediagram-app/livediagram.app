# Chair

A Behaviour element an Avatar-mode character **sits down in** when it walks
into one.

## Why

Avatar mode ([Avatar mode](../008-canvas/avatar-mode.md)) put people inside the canvas and gave them one thing to
do there: walk. A chair gives the room furniture, and furniture is what turns a
space into a place.

It earns its keep the moment a canvas has more than one: eight chairs around a
table is a seating plan, an attendance display, and a turn-taking device all at
once, drawn with elements the author already knows how to place. "Everyone grab
a seat" is a thing facilitators say, and on this canvas it becomes literal.

It is also the cheapest possible version of the idea: the walk hook already
fires when a character arrives on top of something, which is exactly how the
portal ([Portal element](portal-element.md)) works.

## The element

A **shape kind**, `chair`, in the palette's **Office** category (its **Desks** group) ([The Space categories](../010-palette/palette-top-level-categories.md#the-space-categories)), beside the desk, the sofa and the
meeting table.

- Drawn as a chair seen from above-front: a seat, a back, and a shadow, so it
  reads as furniture rather than as a box with a label. It is drawn **upright at every facing**
  (see [Facing](#facing)).
- **In 3D**, a wooden dining chair with a rolled cushion and a curved, upholstered back
  ([3D engine](../008-canvas/3d-engine.md) "Believable chairs").
- **`ShapeElement.chairFacing`**: `'n' | 'e' | 's' | 'w'`, which way the seat
  points. Absent = `'n'` (back at the top, sitter facing down the canvas, toward
  the reader). Turned with Rotate Left / Right or the Facing dial on the selection toolbar, or with
  Space while placing it ([Turning furniture](furniture-facing.md)).
- **No settings `…` on its face.** Every other Behaviours card carries the
  shared ellipsis in its corner ([Canvas and palette](../008-canvas/canvas-and-palette.md)); a chair is furniture, not a card,
  and its one setting (its facing) is on the toolbar, so an ellipsis over
  the backrest only reads as a control on the seat.
- Its `label` is optional and renders under the chair: "Scribe", "Facilitator",
  "Alex": a chair that is somebody's chair.
- Otherwise a completely ordinary element: move, resize, theme, group, copy, export. It turns a quarter at a
  time rather than rotating ([Turning furniture](furniture-facing.md) "No free rotation").
- **One drawing, on the canvas and in an export.** The chair is a piece of the shared furniture table
  (`FURNITURE_ART` in `@livehuddle/document`) with the desk and the sofa: `FurnitureView` and the
  headless render (`svg-render-faces.ts`) both paint it, with one seat rule (`chairSeatFill`: the
  element's fill, or with the default `transparent` a wash of its stroke).
- **Animations ([Canvas and palette](../008-canvas/canvas-and-palette.md)) run on the drawing, not the box.** The element box is
  transparent, so the box versions of glow / pulse / trace / gradient would
  ring and fill a rectangle around nothing. Those four ride the chair's own
  silhouette instead (a drop-shadow, and a hue cycle for gradient), the same
  way a sticker's do ([Stickers](../010-palette/stickers.md)). The motion animations (bounce, float, swing,
  ...) move the whole element as they do on any other.

## Facing

Every piece of furniture with a front turns the same way: [Turning furniture](furniture-facing.md) owns the facings,
the turn, the Rotate buttons and Space while placing. What is the chair's, the desk's and the sofa's own follows.

Every seat (chair, desk, sofa) is drawn from **one camera**: the room's, looking down
at the canvas from the front at about forty-five degrees, the same camera the Avatar-mode characters
are drawn from. From it you see the tops of seats, desks and cushions, and the front face of anything
that faces you; **gravity always points down the screen**, so legs stand on the ground below the
piece and its shadow falls under it. Turning a piece **never rotates its drawing**: each facing has a
drawing of its own.

| Facing        | The sitter faces | What the room sees                                                 |
| ------------- | ---------------- | ------------------------------------------------------------------ |
| Down (`'n'`)  | down the canvas  | the **front**: the seat and the backrest's face behind it          |
| Up (`'s'`)    | up the canvas    | the **back**: the backrest's back nearest you, the seat beyond it  |
| Left (`'e'`)  | left             | the **side**: the seat from above, the backrest a bar on its right |
| Right (`'w'`) | right            | the side, mirrored                                                 |

- A side view keeps the piece's footprint: a sofa turned to face left is **tall**, its two cushions
  one above the other, its arms at the top and bottom ends and its legs only under its lower end.
  This is why a quarter turn changes a desk's or sofa's box (below).
- The seat points move with the drawing: a sitter lands on the seat in every
  view, never on a backrest.
- A desk's monitor turns with it: from the front you see its back, from the back its screen, from the
  side its edge on its stand.

## Sitting

A character sits only when you **tap or click a seat** (Work Tracker 1562, the owner: "you only sit when you tap the
seat"). The press walks it there and seats it, fired **once on arrival** by the same `useAvatarWalk` mechanism the
portal uses (not every frame it stands there).

- **Only the seat you pressed.** A click-walk sits you only in the piece its destination is in: clicking a chair (a
  desk, a sofa, a meeting table) walks you there and sits you down. **Steering never sits you**: the arrow keys and
  the walk stick walk you up to a seat and you stay standing; a push from a peer never sits you either. Only a press
  on the piece does. (`sitsOnEntry` in `@livehuddle/avatar`'s walk: a walk with no click to aim at sits nobody.)
- **Seats are solid** (the owner, 2026-12-01: "currently I can walk through objects like sofas, NO I should walk
  around unless I am going to sit on it intently"). Every piece that seats a character blocks walking across its box
  as a room's wall does: a walk somewhere else routes round it, and the arrow keys, the walk stick and a push slide
  along it. The two exceptions are the pieces you walk into, the Office Pod and the Phone Booth, whose own walls
  already block (office.md "Office Pod", workday-pieces.md). Only the piece a click-walk is going to sit you in opens
  for that walk: the route goes round everything else to the side of the piece nearest the seat you pressed, and then
  steps in and sits you. When no way round reaches it (a seat in the middle of a packed row), that one walk goes
  straight to it as walks did before, so a free seat can always be sat in. (`seatSolidSegments` in
  `@livehuddle/avatar`'s collision, run by `useAvatarWalk` beside the walls; built once per change to the board, the
  step test reads only the seats near it.) The office dog and the Receptionist walk round seats too
  ([Workday pieces](workday-pieces.md) "Pet Bed and its dog", [Receptionist](../008-canvas/receptionist.md) "His day").
- **No seat cuts a Space up.** On every template's every floor, every spot a character can walk to from where people
  arrive (the Avatar Pad, or a floor's Stairs or Elevator) on the walls alone stays reachable with the seats solid, in
  the 2D view and the 3D view alike: no seat stands across a pod's door or closes a gap between two pieces into a
  dead end (`template-seat-reach.test.ts` in `@livehuddle/templates`).
- **Standing up puts you just outside the piece**, a step off the edge of its box nearest your seat (a sofa's front,
  a meeting table's chair side), and the move that stood you up carries on from there, so you never walk out through
  the piece. Changing seats on the same piece (below) stays inside it.
- The character **snaps to the chair's seat point** and switches to a seated
  pose: legs forward, body lowered, **facing the way the chair faces**
  (`n` down the canvas, `e` left, `s` up, `w` right: the same words the menu
  tiles use). The seat point turns with the chair, so the sitter lands on the
  seat rather than on the backrest of a sideways chair.
- **Any movement stands you up** (Work Tracker #560). While seated, a move is a move: an arrow key, a push of the touch walk stick, a click or tap
  on the floor, on a piece or on a peer, or a walk somebody else starts for you (a Directory's Walk There, a talker's
  bars) stands the character up and starts that move in the same gesture, with no second press. Clicking **the seat
  you are sitting on** keeps you in it; clicking **another free seat on the same piece** moves you to it (below). Keys typed into a field (a panel's search, the message composer) are the
  field's, not movement, so typing never stands you up; nor do a pressed piece that acts in place, a reaction or a
  wave. While a game runs at the Ping-Pong Table you sit at, **W**, **S**, **Arrow Up** and **Arrow Down** are your
  paddle's and stand nobody up ([Social pieces](social-pieces.md#controls)); every other move still does.
- **A taken seat can't be chosen** (Work Tracker 1562). Clicking a seat somebody is already sitting in does not seat
  you, on that seat or any other: your character **stops beside the piece**, just outside it on the side it came
  from, and stays standing. Hovering a taken seat with a mouse says so: a small **Taken** tip beside the pointer,
  naming the sitter (**Taken by Sam**), found in the 3D scene as every press is (`SceneHoverTip`, `seatTakenHoverText`).
- **Which seat: the one you clicked** (Work Tracker 706, #709, 1562). A click on a piece with several seats (a sofa,
  a bench, a meeting table, an Office Pod) picks the **seat nearest the click**, so a click on either end of a bench,
  a sofa or an Office Pod sits you at that end, wherever your walk came in from. In the 3D view the click's point is
  where the press meets the piece's model, kept inside its box, so the cushion you see under the pointer is the one
  you get. That seat free, you sit on it; taken, you stop beside the piece (above). (Until #709 a click also sat you
  nearest where you arrived, which on a long bench walked you round to the near end whichever end you clicked; until
  1562 a taken seat sat you on the free seat nearest the click.)
- **Changing seats** (Work Tracker 1562). Seated, a click on another seat of the piece you sit on stands you up and
  walks you to it, and arriving sits you there, as a first click would: a free one seats you, a taken one leaves
  you standing beside the piece. A click on the seat you already hold keeps you in it.
- **There is no Stand button.** Standing up is implied by moving, on a desktop and a touch screen alike, so the
  seated character carries no press of its own and a double-click means nothing more than a click.
- A seated character can still **wave and react** ([Avatar mode](../008-canvas/avatar-mode.md)). Sitting removes
  locomotion, not personality.
- A seated character **cannot be pushed** ([Avatar mode](../008-canvas/avatar-mode.md) "You can push each other"):
  clicking it walks you up beside it and sends no push, and a push that reaches a sitter anyway (they sat while you
  walked over) is ignored.

## Occupancy is presence, never document state

Who is in a chair rides the `avatar` RoomOp, as
`seatedOn: elementId | null` on `AvatarPresence`, with `seat: { index, at, tie, of }` beside it: which of
the piece's seats (`index`, in `seatPoints` order), when the sitter sat (`at`, their clock's epoch
milliseconds), a random tiebreak drawn at that moment (`tie`) and how many seats the piece had when that index was
taken (`of`, so a seat number read against a table that has since grown or shrunk is read as the seat it was, see
[A table that loses seats](#a-table-that-loses-seats)). **Nothing is written to the
document.**

This is the rule that makes the feature safe, and it is [Avatar mode](../008-canvas/avatar-mode.md)'s rule
unchanged: everyone's character is authoritative on its owner's machine. So a
chair cannot be left permanently occupied by someone who closed their laptop, a
chair's occupancy cannot conflict between two clients, and no seating state
reaches the stored document or undo.

- The chair renders **occupied** by its sitter and their name in a pill above it, derived from the peer presence
  the canvas already receives. A taken seat draws **no ring**: the sitter in it and the pill say it is taken, and a
  ring round every seated person, yourself included, was noise the owner asked to remove (2026-11-17).
- **The name pill clears the sitter's head.** The pill names the sitters in seat order and sits above the
  highest head among them, measured from each sitter's seat and drawn size (Small, Regular or Tall), with room
  for the name chip and status over that head, so a sprite never covers it, on a tall chair or a short bean bag
  alike. It never sits lower than the piece's top edge.
- **A game names its own players.** While a piece shows a game (a Ping-Pong Table's Ready, score or win, which
  [Social pieces](social-pieces.md) "Scoring" puts above the table in each player's colour), it shows no name pill:
  the pill sat over the table's middle, which the camera centres on at a small screen, and doubled the score pills
  (Work Tracker 753). The pill comes back as the game goes (a player stands up, or a screen's motion is reduced),
  and every other occupied piece keeps its pill, which helps find people.
- **Each sitter's name chip stays readable.** Sitters side by side have their name chips spread apart in a row
  rather than stacked over one another ([Avatar mode](../008-canvas/avatar-mode.md) "Seated neighbours' chips never
  cover each other"), so on a sofa, a bench or a pod every name reads whole beneath the pill.
- **One sitter per seat, with no lock.** A seat is taken while somebody's presence says they sit in
  it; nothing else holds it, so it cannot get stuck. Two people who arrive at the same seat at once
  (each seated before the other's presence arrived) settle it the same way on every machine: the
  **earlier `at` keeps the seat, then the lower `tie`**, and the other stands up beside the seat as if
  they had found it taken. A packet without `seat` (an older client) holds the seat **nearest its
  feet** and counts as the earliest, since that client never gives a seat up.
- Sitting down and standing up are told to the room **at once**, not at the next heartbeat, so the
  seat reads taken or free to everyone within a packet's flight.

### A table that loses seats

A Meeting Table's seat count changes when a Long Table is dragged longer or shorter, or retyped in place to a Meeting
Table and back ([A piece's type](office.md#a-pieces-type)) (Work Tracker 831). Its seats always run the far row left
to right, the near row left to right, then the left end and the right end, so a seat keeps its place in that order
when the count changes:

- **A seat that remains keeps its sitter.** A far-row or near-row seat whose place along its row the new table still
  has (the first two of each row on a Meeting Table), and both end seats always, keep the person sitting there: they
  stay seated, carried to that seat's new spot as a moved table carries them
  ([Turning furniture](furniture-facing.md) "Somebody sitting in it is carried round"), keep their claim's `at` and
  `tie` (so nobody who stayed seated loses the seat to anyone), and send the seat's new number with the new count.
- **A seat that is gone stands its sitter up beside the table**, off the edge nearest where they sat, as if they had
  found it taken. They never float where the old chair was, and never take a seat somebody else still holds. They
  can sit again on any free seat, as always.
- **Every machine reads a stale seat the same way.** Until a sitter's own machine sends the new number, the others
  read their old `index` against their old `of` by the same rule: a seat that remains is drawn and held where it now
  is, and a seat that is gone holds nothing (no ring, and nobody yields to it). A packet with no `of` (an older
  client) is read as before.
- A peer who leaves the mode, changes tab or disconnects vacates every chair
  for free, because their presence went away.

## Desk and sofa

Two more pieces of furniture seat a character exactly as a chair does, beside it in **Office**'s **Desks** and **Breakout** groups:

- **Desk** (shape kind `desk`): a chair pulled up to a desk with a computer on it, the monitor's
  screen toward the room. Whoever sits at it **faces the computer**, so a new desk is placed with
  the desk at the back and the chair in front: `chairFacing` `'s'`, the sitter facing up the canvas
  with their back to the room.
- **Sofa** (shape kind `sofa`): a two-seater, a long back, two arms and two cushions. It has **two
  seat points**, and a character sits on the one **you clicked** ("Which seat" above); seated on one, a click on the
  other moves you over ("Changing seats" above). A new sofa faces the reader (`'n'`).

Both share the chair's rules unchanged: the same `chairFacing` field and **Desk** / **Sofa**
menu section (the Chair section, titled for the furniture it is on), arrival seating through the
same walk hook, the same seated guards and ways of standing, and occupancy as presence (the sitters'
names above). A cushion takes one sitter, as a chair does; a sofa takes two.

Where they differ from the chair:

- **Turned, not stretched.** Neither is square, so turning one a quarter (Down to Left, say)
  **gives its box the side view's proportions about its centre, at the same scale** and shows its side view ([Facing](#facing)), so a sofa against
  a side wall is a tall sofa rather than a squashed one. A chair is square enough to turn in place.
- **Aspect locked** to their drawings, like the chair.
- **One drawing, on the canvas and in an export**: the chair, the desk and the sofa are a shared
  table of parts in `@livehuddle/document` (`FURNITURE_ART`), one drawing per view, that both
  renderers paint.

## Lounge Sofa

A comfier sofa for a home, apart from the office's **Sofa** (the owner, 2026-11-30: "The current sofa should move to
office, you should make a new comfier sofa for Home"). Shape kind `lounge-sofa`, caption **Lounge Sofa**, the first
tile in **Home**'s **Lounge** group ([Groups in a flyout](../010-palette/palette-top-level-categories.md#groups-in-a-flyout)).

- **Look**: plush and homely beside the Sofa's trim two-seater. A deep, low three-seater: a tall, soft back of three
  plump back cushions, thick rounded arms, three deep seat cushions, two scatter cushions (mustard and cream) in its
  corners, and short tapered wooden legs. Unstyled it is a warm terracotta fabric (`#c0714f`); its fill recolours the
  fabric, and the cushions and legs keep theirs.
- **Seats three**: three seat points side by side, one on each cushion; a character sits on the one you clicked, as
  on the Sofa ("Which seat" above). Seat 0 is the same cushion
  in every view.
- **Turns** like the Sofa: four facings, a new one facing the reader (`'n'`); a quarter turn gives its box the side
  view's proportions. Aspect locked, no label.
- **Size**: 184 x 88 px on the canvas (the Sofa's 152 x 85 seats two), its three seats 46 px apart.
- **In 3D**: rounded soft cushions (no blocky soft goods), its seats at the Sofa's height, so a sitter sinks into
  the middle of each cushion. Indoors only, like the Sofa.
- Everything else is the chair's: the same walk, seated guards, ways of standing, occupancy as presence and the
  `Sit` telemetry below.

## Telemetry

Sitting down fires `track('Canvas', 'Used', 'Sit')` from `useAvatarWalk`'s `sitOn`, once per sitting, on any piece with a seat (a chair, a desk, a sofa, a lounge sofa, a bench, a bar stool): that someone sat, never where or on what ([Telemetry](../017-telemetry/telemetry.md)). Standing up is not counted.

## Not in scope

- **No walk-to-the-nearest-free-chair.** Sit where you walked; a taken chair stops you beside it
  rather than sending you to another chair.
- **No table element.** A chair is furniture the room already knows how to
  arrange around whatever the author drew.
