# The immersive pass

Status: **approved** (the owner, 2026-11-28: "make sure all the templates we have are amazing and use everything they
need that we now support ... see if we are missing any valuable templates too. Each template must be impressive and
detailed and incredible."). Planned, not built yet.

Every Space in the catalogue ([Virtual Office and space templates](virtual-office-template.md)) is rebuilt once more,
after [Laid out for the 3D view](virtual-office-template.md#laid-out-for-the-3d-view), so each one uses the pieces
livehuddle now has: lamps and outdoor lights for the night, the Plan Board, Diagram Boards and Posters on the walls, the
Fish Tank, the Chess Table, Balloons, the Karaoke Mic, the Team Garden, Rivers, Bridges, Roads, Bus Stops, Food
Trucks and the Train Line outside, tree species and rug and Door types, and the new [Bed](../009-elements/bed.md).
This page holds the rules of the pass and the Office and Campus Spaces;
[The immersive pass, continued](immersive-templates-more.md) holds the buildings with floors, the Homes, the Outdoor
and Recreation Spaces, the Events, the Games Rooms and the Music Hall; [New Space templates](new-space-templates.md)
holds the seven templates the pass adds.

## Why

The audit behind this pass (2026-11-28, every room's size and fill measured by building each template) found the
newest pieces in at most one template each and seven in none (the Floor, Table and Desk Lamps, the Poster, the Weight
Bench, the Train Line and the Corridor), every Tree an Oak, the Persian, Kilim and Striped Rugs and the Double and
Revolving Doors never used, and no light anywhere: at night ([Sky, light and weather](../008-canvas/sky-and-weather.md))
every Space was dark. Rooms read empty (the Hotel's six suites alike at 0.09 fill, the Wellness Studio's Yoga Studio at
0.05), and a hall for demos had no Screen. A Space someone opens for the first time should feel lived in, by day and
by night.

## The rules of the pass

### What stays

- **Each Space keeps its purpose, name, rooms and key pieces.** A room may grow and a piece may move or turn; nothing
  the sections of [Virtual Office and space templates](virtual-office-template.md) list is removed, except where this
  page moves a piece to a better room (the Virtual Office's Jukebox, the Music Hall's coat racks).
- **Every rule of the 3D layout holds**: wall pieces on a wall facing into the room, seats facing what they belong to,
  120 px aisles, 160 px clear in front of every Door, outdoor paths 112 px wide, Room Signs inside by the Door, paths
  square to the canvas and no path under a piece ([Made for 3D](../007-editor/templates-by-mode.md#made-for-3d)).
- **Fill stays under 0.4** (`template-roomy.test.ts`): a room near the limit (the Interview Suite's Debrief Room at
  0.40, the Virtual Office's Desks at 0.31, the Garden Retreat's Summer House at 0.31) grows before it takes anything
  more. A room this page says grows grows by the amount given, and its neighbours move with it so they still share
  one wall.
- **Every room has a reason** (Work Tracker 1076) and every Space has an arrival row in
  [Avatar Pad](../009-elements/avatar-pad.md#where-a-spaces-pad-stands).

### Light indoors

Every room people sit or work in has at least one lamp ([Lamps](../009-elements/office-amenities.md#lamps)), so a
Space at night glows room by room.

- **A Focus Light or a Desk Lamp on a desk**: a working desk gets a Focus Light (the team's own desks) or a Desk Lamp
  (a study, a library, a teacher's desk). Both stand on the desk, which the check allows.
- **A Floor Lamp beside a sofa or a reading seat**: a Table Lamp stands only on a Desk, a Hot Desk, a Standing Desk or
  a Meeting Table, so a sofa's light is a Floor Lamp at its end, never a Table Lamp on the floor.
- **A Table Lamp on a meeting or dining table** where the table is for talking (a cafe's tables, a kitchen-diner).
- **Two Floor Lamps in a hall's back corners** (a gallery, a training room, a cinema room), so a big room is lit at
  its edges.

### Light outdoors

Every site with a path, a road or a lawn is lit along its walks, using the right [Outdoor
light](../009-elements/outdoor-lights.md) for each place:

| Place                                 | Light                                         |
| ------------------------------------- | --------------------------------------------- |
| A Road, a Bus Stop, a Car Park        | **Street Lamp**, one every 300 px or so       |
| A park, a plaza, a promenade          | **Lamppost**, either side of a plaza          |
| A narrow path or a drive              | **Bollard Light**, lining both sides          |
| A terrace, a food court, picnic seats | **Festoon Lights**, strung behind the seating |
| A door, a step, a pond or a bridge    | **Lantern**, one either side                  |
| A beach, a fire circle                | **Garden Torch**, round the circle or the bar |

- A light stands on the lawn or the sand beside a path, never on the path's stones (`template-paths.test.ts`).
- A Street Lamp, a Lamppost and a Fountain are also where the birds perch ([Wildlife](../008-canvas/wildlife.md)), so
  a lit walk is a lively one.
- Lights cost little: every lamp's glow on a tab is three draws however many there are, so lighting a site fully is
  never a performance question.

### Trees, rugs and doors

- **Tree species** suit the place ([Tree species](../009-elements/office.md#tree-species)): palms on a beach and a
  roof terrace, pines and birches at the lodge, willows by the water, cherries and maples in a park or a campus, an
  Oak where nothing else fits. No site is all one species unless it is a forest.
- **Rug types** ([Rug types](../009-elements/office.md#rug-types)): a Persian under a lobby's or a lounge's sofas, a
  Kilim in a cosy room, a Striped Rug in a cafe, Runners as yoga mats, a Doormat inside a home's front door.
- **Door types** ([Door types](../009-elements/room-builder.md#door-types)): a Revolving Door at a hotel's, a tower's or a
  client lounge's front entrance, a Double Door into a hall (an All-Hands Hall, a ballroom, a main hall), a sliding
  glass Door on a glass room, a swing Door everywhere else.

### Walls

- **Posters** ([Poster](../009-elements/poster.md)) hang where a real place hangs pictures: values in an office,
  menus in a cafe, gig posters in a foyer, art in a gallery, high scores in an arcade. Each hangs on a wall face clear
  of every other wall piece (`template-wall-pieces.test.ts`); a template's posters start with no picture, the empty
  frame, for an Editor to fill.
- **A Plan Board** ([Plan Board](../009-elements/team-pieces.md#plan-board)) where a team plans (a studio, a team floor,
  a training day), a **Small Diagram Board** ([App boards](../009-elements/app-boards.md)) wherever people meet to think
  (a meeting room, an interview room, a classroom), a **Calendar Wall** where a group keeps its dates.
- **A Karaoke Mic** stands only in a room with a Screen, since its words show on the nearest Screen
  ([Karaoke Mic](../009-elements/gathering-pieces.md#karaoke-mic)); a room that gains a Mic and has no Screen gains a
  Small Screen too.

### The check on every tab

- **Every template, every tab, every floor passes `template3dFit`** ([Made for
  3D](../007-editor/templates-by-mode.md#made-for-3d)). Until this pass the check ran on fourteen templates (`REBUILT`
  in `template-3d-fit.test.ts`) and the nineteen drawn to size were never checked. The pass widens it to every kind in
  `TEMPLATES` and every floor `templateFloors` gives, the seven new Spaces too, so no Space can slip again.
- **The Games Night Den is fixed first**: today a plant stands on the Hall's Room Sign by the Den's door (the check's
  `overlap` rule: "plant at 1119,-57 stands on room-sign at 1067,-48"). The plant moves along the wall, clear of the
  sign, the sign staying by the Door.
- **The budget holds**: the check stays under its 400 ms budget for three runs on the biggest tab (the Company Campus,
  about 180 pieces after this pass, and the Riverside Town), measured after the change.

### Moving pieces on a tab

Animated pieces run on the scene's frame loop (fish, balloons, river leaves, buses, trains, the Food Truck's hatch,
wildlife), so a tab holds **at most one Train Line, two Rivers and two Bus Stops**, and frame time is measured on the
Riverside Town and the Company Campus after the change.

## Office

### Virtual Office

- **Reception**: a **Revolving Door** at the entrance in place of the swing Door, a **Persian Rug** under the waiting
  sofa, a **Floor Lamp** at the sofa's end and a **Team Photo Wall** on the side wall.
- **Desks** grows 15% deeper (it is at 0.31): a **Focus Light** on every one of the six desks (four more), a **Plan
  Board** on the back wall for the team's work, and two small portrait **Posters** either side of it.
- **Meeting Room**: a **Small Diagram Board** on its side wall and a **Clock** over the door.
- **Kitchen**: keeps its Fish Tank; a **Calendar Wall** of team events on its back wall beside the counter run.
- **Lounge**: the **Jukebox** moves here from the Focus Room, a **Chess Table** for two by the bookshelf, and a
  **Floor Lamp** at the sofa's end.
- **Focus Room**: a **Desk Lamp** and a **Focus Light** on its desk.
- **Lit by**: two Floor Lamps, a Desk Lamp and seven Focus Lights.
- **To use**: the Plan Board, the Diagram Board, the Calendar Wall, the Chess Table, the Jukebox, the Fish Tank, with
  the Reception Desk's bell, the Nap Pod, the Phone Booth and the dog as before.
- **Signs**: the Room Signs as before.

### Coworking Space

- **The desks**: four of the eight plain desks become **Hot Desks** (showing who sits there), two **Standing Desks**
  join them, and the six seated desks each get a **Focus Light**.
- **Members' Kitchen**, a corner of the floor at its top right: a Kitchen Counter with a Coffee Machine on it, a
  Fridge, a Microwave and a **Vending Machine**.
- **Print corner**: a Printer and a Copier against the wall by the Lockers.
- **Walls**: a **Calendar Wall** of member events beside the Notice Board, and four **Posters** along the back wall.
- **Lounge**: a **Kilim Rug** under its sofa, two **Floor Lamps** either end and a **Reading Nook**.
- **By the entrance**: a Coat Rack, an Umbrella Stand and a **Directory**.
- **Booth 2** gains a second Phone Booth, matching Booth 1.
- **Meeting Room**: a **Small Diagram Board** on its right wall beside the table.
- **Lit by**: two Floor Lamps and six Focus Lights.
- **Signs**: the Directory by the entrance and the Room Signs as before.

### Team Pod

- **The pod** grows 20% wider.
- A **Plan Board** on the back wall behind the stand-up table, the room's signature, and a **Small Diagram Board** on
  the side wall.
- A **Focus Light** on each of the four desks.
- A sofa nook on a **Round Rug** with a **Floor Lamp**, two **Posters** and a **Fish Tank** against the side wall.
- **Lit by**: a Floor Lamp and four Focus Lights.
- **Signs**: none (one room, nobody passes).

### All-Hands Hall

- **Stage**: a **Cinema Screen** on the wall behind the stage for demos, and **Balloons** at both front corners of the
  stage for the celebrations. The Podium and Raise Hand stay the way to take questions (no Karaoke Mic: a town hall's
  questions are not karaoke).
- **Foyer**, a new room about 1248 × 300 along the hall's front wall, sharing it: a **Double Door** into the hall and
  the front door out, a Coat Rack, an Umbrella Stand, a **Directory**, a Coffee Machine, a Water Cooler, a **Team
  Photo Wall** and two **Floor Lamps**.
- **Hall**: a **Clock** on the back wall showing the team's time zones, four **Posters** down the side walls and two
  more plants.
- **Lit by**: two Floor Lamps in the Foyer and two in the hall's back corners.
- **Signs**: the Directory in the Foyer, a Room Sign inside the hall by its Double Door.

### Focus Library

- A **Desk Lamp** on each of the six desks, the library's light, **Floor Lamps** by the sofa and by the Reading Nook,
  and a **Persian Rug** under the reading corner.
- Two more **Bookshelves** along the walls (six in all), a **Fish Tank** for calm, a **Timer** for a Pomodoro and a
  **Clock**.
- Two small portrait **Posters** (quiet please) by the door.
- **Lit by**: six Desk Lamps and two Floor Lamps.
- **Signs**: none (one room).

### Interview Suite

- **Interview 1** and **Interview 2**: a **Small Diagram Board** each for a system design question and a **Timer** each;
  a Water Cooler in Interview 1.
- **Debrief Room** grows 20% wider first (it is at the limit), then takes a **Small Diagram Board**.
- **Waiting area**: a **Fish Tank** to calm the nerves, two **Floor Lamps** by the sofas, three landscape **Posters**
  of the company's values, a Bookshelf, a Coat Rack and a **Team Photo Wall** of the team they would join.
- **Lit by**: two Floor Lamps.
- **Signs**: the Directory and the Room Signs as before.

### Client Lounge

- **Boardroom**: a **Small Diagram Board**, a Drinks Cabinet and two **Floor Lamps**.
- **Pitch Room**: a **Plan Board** showing the client's project.
- **Quiet Room**: a **Floor Lamp** and a **Reading Nook**.
- **Lounge**: a **Fish Tank**, a **Persian Rug** under the sofas, two **Floor Lamps**, a **Team Photo Wall** as the
  portfolio and two large landscape **Posters**.
- **Entrance**: a **Revolving Door**.
- **Lit by**: seven Floor Lamps.
- **Signs**: the Directory and the Room Signs as before.

### Document Room

A light touch: the wall screen stays the hero.

- A **Small Diagram Board** on a side wall for notes, a **Clock** on the other side wall near the front, two **Floor
  Lamps** in the back corners and a **Bordered Rug** under the front rows.
- **Lit by**: two Floor Lamps.

## Campus

### Company Campus

- **Site** grows about 600 px wider, on the gate side.
- **Desks**: a **Focus Light** on each of the eight desks, a **Plan Board** and a **Small Diagram Board** on the
  walls.
- **Meeting Room**: a **Small Diagram Board**.
- **Focus Room**: a **Desk Lamp** on its desk.
- **Auditorium**: a **Double Door** and a **Podium** on the stage.
- **Bar**: a **Floor Lamp** by its sofa.
- **Reception and Cafe**, a new room by the Car Park where people arrive: a Reception Desk, a **Directory** inside,
  a Coffee Machine on a Kitchen Counter, two Meeting Tables and a **Fish Tank**.
- **Grounds**:
  - A **River** across the bottom of the garden with a **Bridge** carrying the main path, a willow and a birch at the
    water (ducks come to it).
  - A **Train Line** with its **Platform** along the back of the site behind the Auditorium, a path round to the
    garden walk, and a **Signpost** "Station". One train line, the only one on the tab.
  - The Road, the Bus Stop, the Food Truck and the two Car Parks as before, a second **Bike Rack**.
  - Trees by species: two maples, two cherries and a birch among the oaks.
  - Two **Team Gardens** by the Games Room, two **Signposts** at path junctions and a **Chess Table** by the fountain.
- **Lit by**: Focus Lights, a Desk Lamp and a Floor Lamp indoors; outdoors four **Street Lamps** along the Road and the
  Car Parks, **Bollard Lights** lining the main path to the gate, two **Lampposts** at the fountain plaza, and a
  **Lantern** at each end of the Bridge.
- **Signs**: the Directory in Reception and by the gate, three Signposts, the Room Signs as before.

### Conference Venue

- **Site** grows about 300 px down for a road.
- **Foyer Bar**: a registration **Reception Desk** and six **Posters** on its free walls for the poster session.
- **Main Hall**: a **Double Door** and **Balloons** either side of the stage.
- **Breakout 1** to **Breakout 3**: a **Small Diagram Board** each.
- **Quiet Room**: a **Reading Nook** and two **Floor Lamps**.
- **Green Room**: a **Floor Lamp** and a Bookshelf.
- **Courtyard**:
  - A **Road** along the front with a **Bus Stop** for the shuttle and two **Food Trucks** for lunch.
  - Three **Signposts** ("Main Hall", "Breakouts", "Bar").
  - Trees by species: two cherries and three maples.
  - Two **Picnic Tables** under the garden umbrellas.
- **Lit by**: three Floor Lamps indoors; outdoors four **Street Lamps** along the Road, four **Lampposts** along the
  promenade and **Festoon Lights** behind the cafe terrace.
- **Signs**: the Directory by the gate, three Signposts, the Room Signs as before.

### Startup HQ

- **Studio**: a **Focus Light** on each of the six seated desks beside its two Standing Desks, a **Plan Board** of the
  roadmap, a **Small Diagram Board** and two **Posters**.
- **Town Hall**: a **Podium** on the stage and **Balloons** either side for launch day.
- **Kitchen Bar**: a Kitchen Counter, a Fridge, a Microwave and a **Floor Lamp**.
- **Games Room**: a **Foosball Table** and a **Chess Table** (it is at 0.16, with room).
- **Garden**: a short service **Road** along the site's edge with a **Food Truck**, two **Team Gardens**, trees by
  species (two cherries and a birch).
- **Lit by**: six Focus Lights and a Floor Lamp indoors; outdoors two **Street Lamps** by the service road, **Bollard
  Lights** along the front path and **Festoon Lights** behind the campfire circle.
- **Signs**: the Directory and the Signpost as before, the Room Signs.

### School Quad

- **Classroom A** and **Classroom B**: a **Small Diagram Board** at the front, a teacher's Desk with a **Desk Lamp** and
  a Chair, a Bookshelf, a **Calendar Wall** as the timetable, three **Posters** and a **Clock** each; a **Fish Tank** as
  Classroom A's class pet.
- **Lecture Hall**: a **Podium** and **Stage Curtains** on the stage.
- **Library**: two more Bookshelves, a **Reading Nook**, a **Desk Lamp** on both desks and a **Floor Lamp**.
- **Canteen**: two **Long Tables** in place of its one Meeting Table, a Kitchen Counter and a Fridge, and a **Vending
  Machine** on the wall away from the stools (so it no longer stands in their way).
- **Quad**:
  - A **Road** at the gate with a **Bus Stop** for the school bus and two **Bike Racks**.
  - Three **Team Gardens** as the school garden, two outdoor **Chess Tables** and a **Signpost** at the gate.
  - Trees by species: maples, birches and oaks.
- **Lit by**: three Desk Lamps and a Floor Lamp indoors; outdoors two **Street Lamps** by the Road and **Lampposts**
  round the quad's walk.
- **Signs**: the Directory and the Signpost by the gate, the Room Signs.

## Testing

- **Every template, every tab** passes `template3dFit` (`template-3d-fit.test.ts`, `REBUILT` widened to every kind and
  floor), within its budget.
- **The pieces are there**: one presence test per batch (`template-immersive-<batch>.test.ts`) checks that each
  template holds what this page and [the continuation](immersive-templates-more.md) give it, by kind and count (a
  lamp in every room someone sits in, the outdoor lights on every lit site, at least two tree species on every site
  with four or more trees), and the pinned counts in the older tests move with it.
- **Still roomy**: every room's fill stays under 0.4 and every aisle and door rule holds (`template-roomy`,
  `template-paths`, `template-wall-pieces`, `template-room-signs`, `template-reasons`).
- **Seen in the browser**: each changed template walked in Walk mode on a desktop, a phone and a narrow window, by
  day and at night.

## Share roles

As every template ([Virtual Office and space templates](virtual-office-template.md#share-roles)): an Editor creates a
document or tab from it. What each new piece in a Space lets each role do is the piece's own spec's: a Participant opens
a Diagram Board large, plays a Chess Table, sings at a Karaoke Mic and tends a Team Garden as everyone does; a Viewer
walks the Space, sees the lights come on and the trains go by, and reads every board.

## Not in scope

- A light switch, or lights that turn on as people walk in: the lamps follow the time of day.
- Pictures in the template's Posters: they start as empty frames for an Editor to fill.
- Template variants by season (snow, autumn leaves): a follow-up.
