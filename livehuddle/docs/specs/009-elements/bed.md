# Bed

Status: **approved** (decided for the owner, 2026-11-28, with [The immersive pass](../012-collaboration/immersive-templates.md):
the template audit found the Hotel and Suites' six suites alike and nearly empty, and "a Bed piece would be the single
biggest win here"). Built 2026-11-28; the templates place it in their own batches.

A **Bed** is a bed for a hotel suite, a home's bedroom or a lodge's cabin: a low wooden frame, a headboard at its head,
a mattress with a pillow and a turned-down duvet. It comes in three types, **Single**, **Double** and **Hospital** (the [Care pieces](care-pieces.md)' Hospital Bed, 2026-11-30). It is an
[Office](office.md) piece in every way not said here: drawn upright from the room's camera, placed at a fixed size
for its type, aspect locked, no settings `…`, no words on it, an Editor's to place, move, turn, recolour and delete,
and walked round and lain on by everyone in [Avatar mode](../008-canvas/avatar-mode.md).

## Why

A suite or a bedroom with no bed is a sitting room. With one, the Hotel's suites, the homes' upstairs and the Mountain
Lodge's cabins read as the places they are, and a team that meets in a hotel has somewhere to flop at the end of the
day.

## Where it lives

Its tile is in **Home**, in the **Lounge** group after the Reading Nook, with a type picker for Single, Double and Hospital, as every typed piece has
([A piece's type](office.md#a-pieces-type)). Shape kind: `bed`; its type is the stored `variant` (`single`, `double`, `hospital`),
the Single the one an absent `variant` draws.

| Type     | Default size | Seats                                            |
| -------- | ------------ | ------------------------------------------------ |
| Single   | 112 × 184    | One, down the middle of the mattress             |
| Double   | 168 × 184    | Two, side by side, one either side of the middle |
| Hospital | 124 × 184    | One, down the middle of the mattress             |

The Hospital type also has a tile of its own, **Hospital Bed**, in Home's **Care** group ([Care pieces](care-pieces.md)),
as the Long Table's tile places a Meeting Table's `long` type. Its look is the Care pieces' to say: raised on castors,
steel side rails, a padded head board and a lower foot board, a pale blue blanket.

Changing the type in place keeps the bed's head where it was, so a bed against a wall stays against it.

## The piece

- **Its look**, low-poly like the rest of the furniture ([Furniture art style](furniture-art-style.md)): a wooden
  frame on four short legs, a panelled **headboard** at its head standing higher than the mattress, a white mattress,
  one pillow on a Single and two on a Double, and a duvet over the lower two thirds folded back at its top edge. The
  frame and headboard take the piece's own colour (an oak when unstyled), the duvet a soft blue (`#8fa8c8`, its own),
  the sheets and pillows white.
- **A wall piece**: its headboard is its back, and it stands with its headboard against a wall, facing into the room,
  as a Bookshelf does (the check's `wall` rule). A new bed faces down the canvas, its headboard at the top
  (`chairFacing` `'n'`, the Sofa's default).
- **Turned** ([Turning furniture](furniture-facing.md)): it turns as the Sofa does, its box taking the side view's
  proportions about its centre, so a bed against a side wall lies along the canvas with its headboard on that wall.
- **Indoor only**: it is in `INDOOR_ONLY`, so the check never lets it stand in the open air.
- **In 3D**: the frame and headboard as boxes, the mattress a box with softened edges, the pillows and the duvet's fold
  as low rounded shapes, all from the shared model kit; no texture.

## Lying on it

A Bed is a seat in every way the [Chair](chair.md) rules say, with a reclined pose, as the
[Nap Pod](workday-pieces.md#nap-pod)'s seat is:

- **Walk onto it to lie down**: the character lies back on the pillow, head at the headboard, facing up out of the
  bed. A Single takes one; a Double takes two, the seat nearest the feet on arrival first ([Chair](chair.md) "Which
  seat").
- **One person a seat**: a taken seat stops you beside the bed; two people who lay down at once are settled by the
  seat claim, the earlier keeping it. Who lies there is presence, never stored.
- **Moving gets you up**, as standing up from any seat.
- **It sets no status**: unlike the Nap Pod it does not set Focusing; a bed is for a rest, not a do-not-disturb.
- **The camera** frames the bed and you, as sitting frames a seat.

## In the templates

- **Hotel and Suites**: every suite has one or two ([The immersive pass, continued](../012-collaboration/immersive-templates-more.md#hotel-and-suites)):
  a Double in each Classic suite, a Single in each Work suite, a Double and a Single in each Family suite.
- **Family House**: two Singles in the Kids' Room and a Double in the new Main Bedroom, Upstairs.
- **City Townhouse**: a Double in the new Bedroom, Upstairs.
- **Country Cottage**: a Double in the new Bedroom under the eaves, Upstairs.
- **Mountain Lodge**: a Double in each of its three Cabins ([New Space templates](../012-collaboration/new-space-templates.md#mountain-lodge)).
- **Hospital**: a Hospital Bed in each of its four Patient Rooms, and a Single along the Consultation Room's side wall
  as its examination couch ([New Space templates](../012-collaboration/new-space-templates.md#hospital)).

## Share roles

- **Editor**: places, moves, turns, retypes, recolours and deletes it.
- **Participant**: has no palette, so places none; lies on it and walks round it like everyone.
- **Viewer**: lies on it and walks round it like everyone (lying down is presence, which a Viewer has, as sitting is).

Nothing here stores anything but the element itself: no state, no delta, no presence of its own beyond the seat a
character already sends.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · Bed`.
- Lying down: `Canvas · Used · Sit`, as every seat, once per lie-down; never where or on what.

## Export

An export draws the bed as the canvas does (the shared drawing table), in the paper's ink, with no one on it.

## Not in scope

- Bunk beds, a cot, a sofa bed, a four-poster.
- Bedside tables and wardrobes (a Floor Lamp stands beside a bed; a Table Lamp stands only on a desk or a table).
- Choosing the duvet's colour apart from the frame's.
- A sleeping status, or snores.
