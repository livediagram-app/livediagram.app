# Fish Tank

Status: **approved** (the owner, 2026-11-28, with [Wildlife](../008-canvas/wildlife.md): "a new indoor piece (a lit
tank on a stand) with fish swimming, bubbles rising, plants swaying").

A **Fish Tank** is a lit aquarium on a wooden stand: a glass tank of clear blue water with a light along its lid, sand
and pebbles on its floor, a few water plants and a small rock, and fish swimming in it. It is an
[Office amenity](office-amenities.md) in every way not said here: drawn upright from the room's camera, placed at a
fixed size, aspect locked, no words on it, an Editor's to place, move, turn, recolour and delete, and walked round by
everyone in [Avatar mode](../008-canvas/avatar-mode.md). Its one setting is the way it faces, turned from the toolbar (Rotate and the Facing dial), so it has no
Settings dialog.

## Why

An office with a fish tank has somewhere to stop for a moment. It is the one piece of [Wildlife](../008-canvas/wildlife.md)
that belongs indoors, so a reception or a break room gets the same quiet life a garden does.

## Where it lives

Its tile is in **Home** (`collab-home`), in the **Lounge** group after the Table Lamp. Shape kind:
`fish-tank`. Default size 112 × 104.

## The piece

- **Scenery**: its stand blocks (the stand's whole footprint under the tank), so it stands against a wall or in the
  middle of a room; the tank above never blocks. Nobody sits at it; walking up to it rings nothing.
- **Its look**: a dark walnut stand with two doors, the tank on it (a thin dark frame, glass on every side), the water
  a clear aqua, lighter at the top, a lid with a strip light, sand, three pebbles, a rock and three plants. The stand's
  wood takes the piece's own colour (the walnut when unstyled), the water and the fish keep theirs.
- **In 3D** the glass is see-through, as a Glass Room's walls are, so the fish show from every side.
- **Turning** (the owner, 2026-11-30: "why can't I rotate the fish tank"): it turns as the furniture does
  ([Turning furniture](furniture-facing.md)): Rotate Left and Right, **R**, the toolbar's Facing button and the facing
  dial in its Settings. Its front is the stand's two doors and the lid's strip light; from behind, the stand's plain
  back and the tank's dark backdrop filling the glass, a filter hung on it; on its side, narrow and long, the tank end
  on with its fish seen head on, its doors' edge and strip light cheated toward you down the near side. A quarter turn
  gives its box the side drawing's proportions about its centre, and what blocks walking (its stand) turns with it. In
  3D its model turns, and its fish swim along the turned tank.

## The fish

- **Four fish a tank**, small and bright (orange, a blue tetra, a yellow, a red and white), each swimming slowly
  back and forth along the tank at its own depth, turning at the ends, its tail beating; three little streams of
  bubbles rise from the sand and the plants sway gently.
- **The same for everyone**: where each fish is comes from the tank's id and the viewer's clock, as every creature in
  [Wildlife](../008-canvas/wildlife.md#the-same-for-everyone).
- **Reduced motion**: the fish hang still where they are, the bubbles stop and the plants stand still.
- The Wildlife setting does not take the fish away: they are the piece's own.
- In the palette tile, the export and the drawing the fish are drawn, still.

## Performance

Every tank's fish are one instanced mesh, their bubbles another and their plants a third, so ten tanks cost three
draws, not one per fish. A tank out of the view moves no fish. Nothing is allocated per fish or per frame.

## In the templates

- **Virtual Office**: a Fish Tank in the **Kitchen**, against its front wall between the two chairs.

After [The immersive pass](../012-collaboration/immersive-templates.md) (planned): a Fish Tank in the Team Pod, the Focus Library, the Interview Suite's waiting area, the
Client Lounge's lounge, the Company Campus's Reception and Cafe, the School Quad's Classroom A, the Hotel's Lobby and
Spa Room, the Co-working Tower's lobby, the Family House's Living Room, the City Townhouse's Front Room, the Wellness
Studio's Meditation Room and Lobby, the Classroom and the Art Gallery's Foyer; and, in the [New Space templates](../012-collaboration/new-space-templates.md), the Sprint
Studio's Kitchen and the Onboarding Centre's Buddy Lounge.

## Share roles

- **Editor**: places, moves, turns, recolours and deletes it.
- **Participant**: has no palette, so places none; walks round it and watches the fish.
- **Viewer**: walks round it and watches the fish (it is drawn from the board, which a Viewer has).

## Telemetry

Placing one: `Element · Added · Fish-tank`. The fish send nothing.

## Not in scope

- Feeding the fish, naming them, choosing which fish, a bigger or a round tank, a moment when you walk up.
