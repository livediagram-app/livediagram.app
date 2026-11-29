# Water and Transport

Status: **approved** (owner, 2026-11-28, the immersive batch: "River ... flowing water with gently moving surface,
banks, the odd floating leaf drifting by; characters can't walk on the water except across a Bridge", "a Bridge piece
that spans a river or road and is walkable", "Train Line: tracks with sleepers and a platform edge option; every few
minutes a short train passes through", "Bus Stop: a shelter with a sign, placed beside a Road; occasionally a bus
pulls in along that road", "Food Truck: a parked truck whose serving hatch opens at lunchtime by the viewer's local
clock").

Five outdoor pieces that make a Space read as somewhere in a town: a **River**, a **Bridge**, a **Train Line** (and
its **Train Platform** type), a **Bus Stop** and a **Food Truck**. Each is an [Office](office.md) piece in every way
not said here: an Editor's to place, move, resize, turn (where said) and delete, walked by everyone in
[Avatar mode](../008-canvas/avatar-mode.md), no words on it, no settings `…`. They are modelled on the
[Road](road.md): what moves on them (leaves, trains, buses) comes from the piece's id and the viewer's clock alone,
the same moment for everyone, with nothing stored or sent.

## Why

A campus by a river, a park with a footbridge, a station at the edge of the map, a bus that pulls in by the gate and
a food truck that opens for lunch: each is a cheap, quiet way to say the world goes on outside, and gives a Space a
little life while nobody is moving.

## Where they live

All five are in the palette's **Garden** category
([Groups in a flyout](../010-palette/palette-top-level-categories.md#groups-in-a-flyout)):

| Group            | Tiles                                                            |
| ---------------- | ---------------------------------------------------------------- |
| Paths and Fences | ... Road, **Bridge**, Garden Fence                               |
| Features         | ... Pond, **River**, Swimming Pool, Campfire                     |
| Street           | **Train Line**, **Train Platform**, **Bus Stop**, **Food Truck** |

Shape kinds: `river`, `bridge`, `train-line` (its `variant` `plain` or `platform`), `bus-stop`, `food-truck`.

## River

- **Drawn to its size, long either way**, like the Road: the water runs along its longer side, so a box wider than
  tall is a river across the canvas and one taller than wide a river down it. Default 480 × 160, not aspect locked.
  Rivers laid end to end join into one stream (their ends are open).
- **Its look**: a band of water in the element's fill (a clear river blue when unstyled, a deeper blue on dark
  paper), lighter in its shallows along each bank and darker down its middle, a few pale ripple streaks along the
  flow, and a grassy earth bank along each long side (a green lip and a brown face down to the water).
- **Turning**: Rotate Left and Right turn it as a Rug turns: its sides swap about its middle.
- **It flows** along its length, left to right on a river across the canvas and top to bottom on one down it.
- **The water blocks**, as a Pond's does: characters walk along the banks, never on the water, and cross only on a
  Bridge (below). The banks are walkable floor. It lies on the ground with the paths (over the lawn, under
  everything else).
- **In Real 3D** the water lies a little below the lawn between its banks, which shelve down to it. Its surface moves
  gently: pale glints drift downstream at the river's pace and twinkle, and now and then a leaf (green or autumn
  orange) floats by, turning slowly as it goes, fading in at the upstream end and out at the downstream end. The
  glints and leaves are the same for everyone (from the river's id and the clock).
- **Reduced motion**: still water, no glints or leaves.

## Bridge

- **A wooden footbridge**: a plank deck between two rails, a stone footing at each end. Drawn to its size; default
  96 × 240 (a span down the canvas, to cross a river or road across it); not aspect locked. Turns as the River turns.
- **Walkable**: a floor piece that paints over a River, a Road or a Train Line under it. A Bridge whose box crosses
  the whole width of a River (its box covers the river's water from bank to bank) opens a way across the water as
  wide as the bridge: characters walk over it, and stepping off its sides into the river is refused as the water
  always is. A bridge that only reaches part way across opens nothing.
- **Over traffic it is a footbridge**: a Bridge whose middle lies on a Road or a Train Line stands high enough for a
  bus or a train to pass under, with a flight of steps up at each end of its span; characters walking it climb the
  steps and cross at the deck's height. Only the steps lift you onto it: a character walking along the road or the
  line beneath stays on the ground and passes under the deck, never lifted onto it. Anywhere else it is a low bridge, its deck a step above the ground with a
  gentle step at each end.
- In 2D both look the same from above: planks, rails, footings.

## Train Line

- **Drawn to its size, long either way**, like the Road: default 640 × 96, not aspect locked; turns as the Road
  turns. A gravel bed, wooden sleepers every 20 px across it and two steel rails along it.
- **Train Platform** (`variant: 'platform'`): the same track with a concrete platform along the top (or left, on a
  line down the canvas) side of its box, edged with a yellow safety line. Default 640 × 160. The platform is
  walkable floor like the rest.
- **A floor piece**: characters cross the tracks where they like; trains never block a walk.
- **A train every few minutes**: each line's time is cut into 150 s slots and every slot sets off one train, at a
  moment in the slot that lets it pass before the next, going one way or the other. A train is 3 or 4 carriages, all
  in the line's colour (picked from a palette by its id: signal red, navy, forest green, mustard, teal, plum), drives
  at 420 canvas px a second, and fades in carriage by carriage at the end it enters and out at the end it leaves.
  Every viewer whose clock agrees sees the same train at the same spot.
- **Level crossings**: where a Road or a Garden Path crosses a Train Line (its box lies across the line's), a
  crossing light stands at each side of the line beside the crossing: a grey post with a white cross and two red
  lamps. From a few seconds before a train reaches the crossing until its last carriage has passed, the lamps blink
  in turn, twice a second; otherwise they are dark.
- **Out of doors only**: a line whose middle lies in a Room or Corridor draws but runs no trains.
- **Reduced motion**: no trains, the crossing lights dark.

## Bus Stop

- **A shelter with a sign**: a glass-backed shelter with a roof and a bench inside, and a pole with a round bus sign
  beside it. A fixed drawing, 160 × 96, aspect locked, facing down the canvas. Its back panel and pole block; you
  stand in front of it.
- **Placed beside a Road**: the stop's road is the nearest driving Road whose long side comes within 96 canvas px of
  the stop's box and alongside it. Its bus drives the lane nearer the stop.
- **The bus**: in about three slots in four of 200 s, a bus (cream and teal, longer than a car) enters the lane at
  its start, slows to a stop beside the shelter, opens its doors on the stop's side, waits about 7 s, closes them,
  pulls away and drives out at the far end, fading in and out at the ends as the cars do. The same for everyone (the
  stop's id and the clock). While the bus is on its lane, no car is sent down that lane, so none drives through it.
- **A stop beside no road**, or too near a road's end for a bus to pull in, has no bus. It is still a shelter.
- **Reduced motion**: no bus.

## Food Truck

- **A parked food truck**: a boxy van side-on with a serving hatch, an awning and a menu board. A fixed drawing,
  192 × 112, aspect locked, facing down the canvas. The truck blocks; a strip in front of the hatch is where you
  stand.
- **Open at lunchtime**: from 11:30 to 14:00 by the viewer's own local clock its hatch is open (raised over the
  counter), the counter lit and its menu board glowing warm; outside those hours the hatch is shut and the board
  dark. Two viewers in different time zones may see it in different states; each sees their own lunchtime.
- **Walking up to it** while it is open gives you a cold drink (a soda), as walking up to a Drinks Fridge does
  ([Using it](office.md#using-it)); closed, it gives nothing.
- In Real 3D the hatch and board show their state; in 2D the drawing is the truck with its hatch shut and its menu
  board, the same at every hour. The hatch's state is not motion, so reduced motion shows it too.

## Fountain's running water in Real 3D

The Fountain ([Garden Umbrella, Fountain, Pond](social-pieces.md#garden-umbrella-fountain-pond)) runs in Real 3D too
(the owner, 2026-11-28: "the water in the fountain should be running"): a jet rises from the spout and falls back, the
bowl spills droplets in arcs round its rim into the basin, rings ripple out across the basin and fade, and glints
shimmer slowly round it. Every fountain shares the same few instanced meshes; only fountains in view move; reduced
motion leaves the water still.

## Performance

- Every moving thing of one sort on a tab (glints, leaves, carriages, buses, bus doors, crossing lamps, droplets,
  ripples) is one instanced mesh, so ten of each piece cost a handful of draws. Nothing is allocated per frame.
- Only pieces in view move; a tab without any of these pieces builds nothing and does no work for them.
- They move in the scene's own frame loop and never wake it (as the Road's cars).

## In the templates

After [The immersive pass](../012-collaboration/immersive-templates.md) (planned), at most one Train Line, two Rivers and two Bus Stops a tab:

- **River** and **Bridge**: the Company Campus, the Country Cottage's stream, the Garden Retreat and the City Park; the
  Riverside Town (two Bridges) and the Mountain Lodge ([New Space templates](../012-collaboration/new-space-templates.md)).
- **Train Line** with its **Platform**: the Company Campus and the Riverside Town, the only two.
- **Bus Stop**, always beside a Road: the Company Campus, the Conference Venue, the School Quad, the City Townhouse,
  the City Park, the Festival Field, the Expo Hall and the Music Hall; two on the Riverside Town's loop.
- **Food Truck**: the Company Campus, the Conference Venue (two), the Startup HQ, the City Park, the Beach Offsite, the
  Festival Field (three), the Expo Hall (two) and the Music Hall; two in the Riverside Town's square.

## Share roles

- **Editor**: places, moves, resizes, turns, recolours and deletes them.
- **Participant**: has no palette, so places none; walks along rivers and over bridges, crosses tracks, sees the
  trains and buses, and takes a drink from an open Food Truck.
- **Viewer**: the same as a Participant (all of it is drawn from the board, which a Viewer has).

## Telemetry

Placing one: `Element · Added · River`, `Bridge`, `Train-line`, `Bus-stop`, `Food-truck`. A drink from the Food Truck
is the drinks' existing `Canvas · Used · Soda`. Nothing moving sends anything.

## Not in scope

- Rivers that bend, boats, swimming, fish in the river.
- Trains that stop at the platform, passengers, timetables shown anywhere.
- Buses on a road with no stop, people getting on or off.
- Food or menus you choose from, opening hours an Editor sets.
