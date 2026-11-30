# Care pieces

Status: **approved** (decided for the owner, 2026-11-30, with the [Hospital](../012-collaboration/new-space-templates.md#hospital):
"a hospital template", whose spec listed the pieces it was missing). The kit a ward, a clinic or a care home has, so
the Hospital reads as a hospital and not as a hotel with a reception: a **Hospital Bed**, a **Bedside Cabinet**, a
**Privacy Curtain**, a **Drip Stand** and a **Wheelchair**. They are [Office](office.md) pieces in every way not said
here: drawn upright from the room's camera, placed at a fixed size, aspect locked, no settings `…`, no words on them,
an Editor's to place, move, turn, recolour and delete, and walked round by everyone in
[Avatar mode](../008-canvas/avatar-mode.md).

## Why

A ward is recognised by its beds and the things round them: the raised bed with its rails, the cabinet beside it, the
curtain drawn round it, the drip stand at its head and the wheelchair waiting in the corridor. With the Single Bed and
a Floor Lamp the Hospital's Patient Rooms read as hotel rooms. A clinical team rehearsing a ward round, a handover or a
patient's journey needs the place to look like the one they work in.

## Where they live

A **Care** group at the end of **Home** (`collab-home`), after **Gym**
([Category flyout](../010-palette/palette-top-level-categories.md#the-space-categories)): Hospital Bed, Bedside
Cabinet, Privacy Curtain, Drip Stand, Wheelchair.

Home, because Home is where the Bed, the Washbasin and the Restroom already are: someone hunting for a hospital bed
looks beside the bed first, and finds it one group down. Venues holds a hall's fittings (a Stage, a Podium, Pillars),
not a room's furniture, and Office is about desks. A care home is a home, and a ward's rooms are bedrooms with care in
them. Search finds each one by its own words too (a hospital, a ward, a patient, a nurse, a clinic, an IV, a drip).

| Piece           | Kind                         | Default size | Turns                      | Walking                                                                            |
| --------------- | ---------------------------- | ------------ | -------------------------- | ---------------------------------------------------------------------------------- |
| Hospital Bed    | `bed`, `variant: 'hospital'` | 124 × 184    | Yes, as the Bed            | Lain on, as the [Bed](bed.md): one person, down the middle                         |
| Bedside Cabinet | `bedside-cabinet`            | 48 × 64      | Yes                        | Scenery: its cabinet blocks                                                        |
| Privacy Curtain | `privacy-curtain`            | 176 × 128    | Yes, so it runs either way | Scenery: its run along the floor blocks; you walk round its ends                   |
| Drip Stand      | `drip-stand`                 | 40 × 136     | No: it is round            | Scenery: its wheeled base blocks; the pole, the bag and the pump above it never do |
| Wheelchair      | `wheelchair`                 | 64 × 72      | Yes                        | Scenery: its wheels and seat block                                                 |

Sizes are in proportion to the [Bed](bed.md) (a Single 112 × 184) and the [Chair](chair.md): the Hospital Bed is a
Single's length and a little wider for its rails, the cabinet stands about the mattress's height beside it, the drip
stand a Floor Lamp's height, and the wheelchair's seat a chair's.

### The Hospital Bed is a Bed type

The Hospital Bed is the [Bed](bed.md)'s third type, beside the Single and the Double, not a kind of its own. It is a
bed in every way the Bed is (lain on, one seat down the middle, its head against a wall, turned as the Sofa is, indoor
only, "Changing the type keeps its head"), and only its look and size differ. A kind of its own would copy the Bed's
seats, its lying pose, its turn and its wall rule, and drift from them. So its tile in **Care** places a Bed of the
`hospital` type, as the Long Table's tile places a Meeting Table of the `long` type
([Office](office.md#long-table)), and the Bed's own type picker offers Single, Double and Hospital.

## The pieces

Each is drawn in the furniture's vocabulary ([Furniture art style](furniture-art-style.md)), low-poly in 3D from the
shared model kit, no texture. Parts without a colour of their own take the piece's colour, so a recoloured piece
changes where it should and keeps its steel, its wheels and its white.

- **Hospital Bed**: a raised mattress on a steel frame on four castor wheels, a padded head board and a lower foot
  board, and a folding steel side rail along each side of the mattress. The head and foot boards take the piece's
  colour (a clinical blue-grey laminate `#9fb2c6` unstyled, not the home Bed's oak), the frame, rails and castors are steel, the sheets and pillow white,
  and the blanket a pale hospital blue (`#b9d3e0`, its own). Its mattress stands higher than a Single's, so in 3D
  whoever lies on it lies higher, on the mattress's own top.
- **Bedside Cabinet**: a small cabinet on a plinth, a drawer at the top and a cupboard door below, a jug of water and a
  cup on its top. Its body takes the piece's colour (a pale laminate unstyled, `#e8e1d4`), its handles steel.
- **Privacy Curtain**: a curtain hung in folds from a rail on two posts with wheeled feet, as a ward's mobile screen,
  its hem a hand's width off the floor. The curtain takes the piece's colour (a soft sage, `#9cc4b8`, unstyled), the
  rail and posts steel. It is drawn closed, its folds a gentle wave. Standing against a bed's side it screens the bed
  off; a curtain on each side of a bed screens it off on three sides with the wall.
- **Drip Stand**: a steel pole on a five-spoke base with castor wheels, a hook at its top with a bag of fluid hanging
  from it and its line looping down, and a small pump clamped half way up with a lit screen. The pole and base are
  steel, the bag clear with a pale fill, the pump in the piece's colour (appliance white unstyled).
- **Wheelchair**: a seat and back in black fabric on a steel frame, two large wheels with hand rims either side, two
  small castors in front and the footplates. From the side, the classic profile: the big wheel, the seat over it, the
  push handles at the back. The fabric takes the piece's colour (a charcoal unstyled, `#3b4250`).

**Turning**: the Bedside Cabinet, the Privacy Curtain and the Wheelchair turn a quarter at a time, as every piece in
[Turning furniture](furniture-facing.md) does, each with a front, a back and a side drawing; on its side a curtain
runs down the canvas, along a bed against the back wall. The Drip Stand reads the same from every side and does not
turn, as the Floor Lamp does not.

**Free-standing**: none hangs on a wall. The Hospital Bed stands with its head against one, as every Bed does; the
others stand anywhere on the floor.

**Walking**: each blocks like furniture, by its footprint: you walk round a cabinet, a wheelchair and a drip stand's
base. The Privacy Curtain blocks too, though it is cloth: in 3D a character walking through a curtain would pass
through it, and a closed curtain is walked round, from its open end. A curtain beside a bed leaves the bed's foot open,
so the bed is always reached. Nobody sits in the Wheelchair (see "Not in scope").

**Indoor only**: all five are in the check's `INDOOR_ONLY`, so a template never stands them in the open air.

## In the templates

- **Hospital** ([New Space templates](../012-collaboration/new-space-templates.md#hospital)): each Patient Room has a
  Hospital Bed with its head on the back wall, a Bedside Cabinet beside it, a Drip Stand at its head on the other
  side, and a Privacy Curtain along the bed's open side; a Wheelchair waits in the Reception and one in the Main
  Corridor. The Consultation Room's examination couch stays a Single Bed.

## Share roles

- **Editor**: places, moves, turns, recolours and deletes them; changes a Bed's type to and from Hospital.
- **Participant**: has no palette, so places none; lies on a Hospital Bed and walks round them like everyone.
- **Viewer**: lies on a Hospital Bed and walks round them like everyone (lying down is presence, which a Viewer has).

Nothing here stores anything but the element itself: no state, no delta, no presence of its own beyond the seat a
character already sends on a Hospital Bed.

## Telemetry ([Telemetry](../017-telemetry/telemetry.md))

- Placing one: `Element · Added · <Piece>` (`Bed` for a Hospital Bed, as every Bed type).
- Lying on a Hospital Bed: `Canvas · Used · Sit`, as every seat.

## Export

An export draws each as the canvas does (the shared drawing table), in the paper's ink, with no one on the bed.

## Not in scope

- Sitting in a Wheelchair or pushing one (it is scenery), or an ambulance.
- A bed that raises or lowers, rails that fold down, a curtain that opens and closes, or a pump that beeps.
- A ceiling track curtain round a bed on three sides as one piece: two curtains and the wall do it.
- A patient's chart, a monitor on a stand, an oxygen point on the wall.
