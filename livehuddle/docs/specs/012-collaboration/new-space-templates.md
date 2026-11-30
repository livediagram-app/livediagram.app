# New Space templates

Status: **approved** (the owner, 2026-11-28: "see if we are missing any valuable templates too. Each template must be
impressive and detailed and incredible."). Built (2026-11-29): every one in `packages/templates`, held to its
promises by `template-immersive-new.test.ts`.

Seven Spaces the catalogue lacks, found by setting livehuddle's set against the virtual office products teams compare
it with (Gather's onboarding, party and mixer worlds, Kumospace's speed networking and parties, SoWork's onboarding
journeys, Teamflow's team floors, WorkAdventure's town maps). Each is built as every Space is
([Virtual Office and space templates](virtual-office-template.md)) and by the rules of
[The immersive pass](immersive-templates.md#the-rules-of-the-pass): drawn at its final size (`DRAWN_TO_SIZE`),
closed rooms with a Door and a Room Sign, a Directory at the entrance, an Avatar Pad in the middle of the action, a
lamp in every room someone sits in, outdoor lights along every walk, and every tab checked by `template3dFit`.

They are listed in the order of their value; the Career Fair is last and is built only once the other six land.

| Template          | Kind                | Category                   | Floor          | Tabs |
| ----------------- | ------------------- | -------------------------- | -------------- | ---- |
| Sprint Studio     | `sprint-studio`     | Office                     | `concrete`     | 1    |
| Onboarding Centre | `onboarding-centre` | Office                     | `carpet-tiles` | 1    |
| Networking Mixer  | `networking-mixer`  | Events                     | `terrazzo`     | 1    |
| Celebration Hall  | `celebration-hall`  | Recreation, also in Events | `parquet`      | 1    |
| Riverside Town    | `riverside-town`    | Campus, also in Outdoor    | `grass`        | 1    |
| Mountain Lodge    | `mountain-lodge`    | Outdoor, also in Venues    | `grass`        | 1    |
| Career Fair       | `career-fair`       | Events, also in Venues     | `carpet-tiles` | 1    |
| Hospital          | `hospital`          | Venues                     | `tiles`        | 1    |

The **Hospital** came after the seven (the owner, 2026-11-30: "I want a hospital template"), built by the same rules.

Popular stays as it is (Blank Space, Virtual Office, Team Pod, Coworking Space, All-Hands Hall).

## Sprint Studio

**Story**: a product or engineering team's home, built round its rituals: stand-up every morning, planning at the
start of a sprint, a retro at its end, and heads-down work between.

**Who needs it**: software teams, livehuddle's core buyer. They hold stand-ups and retros every day and today build
that room themselves. Its Plan Board is the live link into the team's liveplanner board.

**Rooms**

- **Team Floor**, the open middle and a room of its own: eight desks in two islands with a **Focus Light** each, two
  **Standing Desks**, a Bookshelf and a **Pet Bed** for the team's dog.
- **Stand-up Corner**, on the Team Floor by the islands: a **Round Rug** to stand on, a **Plan Board** on the wall
  showing the sprint board, a **Timer** for the fifteen minutes and a **Clock** of the team's time zones.
- **Retro Room**: a **Whiteboard** on the back wall, two **Easel Whiteboards**, a Meeting Table, a **Suggestion Box**
  for the things nobody says aloud and a **Floor Lamp**.
- **Planning Room** (glass, a sliding Door): a Long Table with a **Table Lamp**, a Large **Screen**, a **Calendar
  Wall** of the sprint's dates and a **Clock**.
- **Focus Pods**: three **Office Pods** and a desk with a **Desk Lamp**, the quiet end.
- **Kitchen**: the kitchen set, a Coffee Machine, a **Fish Tank** and two chairs.
- **Games Corner**: a Ping-Pong Table and a **Chess Table**.
- **Walls**: a **Notice Board** of three pinned notes (how stand-up works here, where the sprint board lives, retro
  on Fridays) and four **Posters** of the team's values.

**Signature pieces**: the Plan Board, the Whiteboards, the Focus Lights, the Timer.

**Arrival**: the Team Floor, between the two desk islands, the Stand-up Corner in view.

## Onboarding Centre

**Story**: a new hire's first day as a walk. They arrive at a welcome, follow a trail of numbered stations, each
telling them one thing about the company, and leave through the garden having planted something.

**Who needs it**: People and HR teams onboarding remote hires. Gather and SoWork both sell onboarding worlds; without
one, livehuddle has nothing for the hiring moment.

**Rooms**

- **Welcome Lobby**: a Reception Desk (its Welcome and its bell), a **Directory**, a **Team Photo Wall** of the whole
  company, **Balloons** either side of the desk, a sofa on a Persian Rug with a **Floor Lamp**, a Coat Rack.
- **1. Meet the Team**: two **Team Photo Walls**, a sofa and two chairs on a rug, a **Floor Lamp** and a **Notice
  Board** (who is who, who your buddy is).
- **2. How We Work**: a **Plan Board**, a **Whiteboard**, a Meeting Table with a **Table Lamp** and a **Notice Board**
  (how a week runs, where decisions are written down).
- **3. Your Tools**: four desks, each with a Monitor **Screen** on the wall before it and a **Desk Lamp**, and a
  **Notice Board** (the tools, how to get access).
- **4. Ask Anything**: a **Suggestion Box**, a Meeting Table, a **Clock** and a **Notice Board** (who to ask, the
  first-week questions).
- **Buddy Lounge**: two sofas on a Kilim Rug facing each other, a Coffee Machine, a **Chess Table**, a **Floor Lamp**
  and a **Fish Tank**.
- **The trail**: a **Signpost** at every turn naming the next station ("1. Meet the Team" to "4. Ask Anything"), so a
  new hire never wonders where to go next.
- **Garden exit**, out of the Buddy Lounge: **Grass**, a **Garden Path**, a Bench, a **Team Garden** ("plant
  yours") and two cherries, lit by **Lanterns** at the door and **Bollard Lights** along the path.

**Notes it pins**: every station's Notice Board comes with two or three notes (`template-notes.ts`), in the Space's
own words, for an Editor to rewrite as their company.

**Signature pieces**: the Signpost trail, the Notice Boards, the Team Photo Walls, the Team Garden.

**Arrival**: the Welcome Lobby, before the Reception Desk, the first Signpost in view.

## Networking Mixer

**Story**: a meetup or community evening for about thirty people: arrive, get a name tag, mingle at high tables, try
a few rounds of speed networking, step away to a quiet corner, hear the host.

**Who needs it**: community managers and meetup hosts, Kumospace's top use case. The Expo Hall is too big and the
Conference Venue too formal for one evening.

**Rooms**

- **Name-tag Desk**, by the entrance: a Reception Desk, a **Directory** and a **Notice Board** of tonight's schedule.
- **Main Floor**, a room of its own: eight Meeting Tables as high tables, each on a Round Rug, a small Stage for the
  host with a **Karaoke Mic** and a Medium **Screen** on the wall behind it, **Balloons** at the stage's corners and a
  **Sponsor Wall** of six **Posters** along one side.
- **Speed Networking Room**: six **Chess Tables** in a row, each a two-seat table, a **Timer** on the wall for the
  rotations and a **Clock**.
- **Bar**: a bar with stools, a Drinks Fridge, a Drinks Cabinet and a **Jukebox**.
- **Quiet Corner**: a **Reading Nook**, a sofa on a rug and two **Floor Lamps**.
- **Coat Room**: Coat Racks, an Umbrella Stand and Lockers.
- **Lit by**: Table Lamps on four of the high tables, the Floor Lamps, **Festoon Lights** behind the Main Floor.

**Signature pieces**: the high tables, the speed-networking row and its Timer, the host's Karaoke Mic.

**Arrival**: the Main Floor, between the high tables, the stage ahead.

## Celebration Hall

**Story**: the holiday party, a birthday, a launch party, a farewell. The one Space a whole team walks into at once at
the end of the year.

**Who needs it**: every team that throws an end-of-year party; the most shared Space moment of the year. The Arcade
Lounge and the Games Night Den are games rooms, not a party.

**Rooms**

- **Party Hall**: a dance floor of **Striped Rugs**, a DJ Stage with a **Jukebox** on it, eight **Balloons** round the
  room, a **Karaoke Mic** before a Large **Screen** on the back wall (a Cinema Screen stands taller than the hall's wall), and **Festoon Lights** strung across.
- **Buffet Room**: two **Long Tables**, a Kitchen Counter with a Microwave, a Drinks Fridge and a Coffee Machine.
- **Photo Booth**: three **Team Photo Walls** for the party's photos and a sofa to pose on, a **Floor Lamp** either
  side.
- **Games Corner**: a **Chess Table**, a Foosball Table and two **Arcade Machines**.
- **Gift Room**: a **Suggestion Box** as the card box, a **Notice Board** of wishes and a **Floor Lamp**.
- **Garden**, out of the Party Hall: **Grass**, a **Campfire** with Benches round it, a cherry and a maple, lit by
  **Garden Torches** round the fire and two **Lampposts** by the doors.
- **Signs**: a **Directory** at the entrance and the Room Signs.

**Notes it pins**: the Gift Room's Notice Board, two notes (write a wish, sign the card).

**Signature pieces**: the Balloons, the Karaoke Mic and its Screen, the Festoon Lights, the Photo Booth.

**Arrival**: the Party Hall, on the edge of the dance floor, the DJ Stage ahead.

## Riverside Town

**Story**: a community's hometown, a place rather than an office, and the showcase of the outdoor set: a river with
bridges, a train that passes, buses on a loop road, food trucks in the square and the lights coming on at dusk.

**Who needs it**: online communities, clubs and Discord-style groups who want a town to meet in. It is also the one
template that uses the Train Line.

**Layout**

- A **River** through the middle of the town with two **Bridges** carrying the main streets over it (ducks on the
  water, willows on its banks).
- A **Train Line** across the top with a **Train Platform** station and a **Signpost** "Station". The one train line
  on the tab.
- A **Road** loop round the town with two **Bus Stops** and a **Car Park**.
- **Town Square** where the main streets meet: a **Fountain** in its middle, two **Food Trucks**, two outdoor
  **Chess Tables**, Benches and **Balloons** for market day.

**Buildings**, each a closed room with a Door onto a street, a Room Sign inside and windows:

- **Town Hall**: a Stage with a **Podium** and Stage Curtains, a Large **Screen**, sixteen chairs either side of an
  aisle and a **Notice Board** of town news.
- **Library**: Bookshelves, two desks with **Desk Lamps**, a **Reading Nook** and a **Floor Lamp**.
- **Cafe**: a bar with stools, a Coffee Machine, two tables with **Table Lamps** and a **Striped Rug**.
- **Pub**: a bar with stools, a Drinks Cabinet, two **Dartboards**, a **Jukebox**, a Fireplace and a **Floor Lamp**.

**Open spaces**

- **Community Garden**: four **Team Gardens**, a Bench and a **Garden Fence**.
- **Park**: **Grass**, a **Pond**, trees of every species (oak, pine, birch, cherry, maple, willow; a palm by the
  square), a **Picnic Table**, a **Hammock**.

**Lit by**: **Street Lamps** along the Road loop about every 300 px, **Lampposts** round the Town Square, **Lanterns**
at each Bridge's ends, **Festoon Lights** behind the square's food trucks, **Bollard Lights** in the park.

**Signs**: a **Directory** at the station, another where the loop road comes in at the south across from the square's walk, and **Signposts** at every junction naming the buildings.

**Performance**: this is the busiest tab in the catalogue (a train, two buses, a river, two food trucks, wildlife);
its frame time and its `template3dFit` time are measured after it is built, inside the same budgets as every tab.

**Signature pieces**: the River and Bridges, the Train Line, the Bus Stops, the Town Square.

**Arrival**: the walk into the Town Square, the Fountain ahead, the Town Hall's door in view.

## Mountain Lodge

**Story**: a winter or forest team offsite, the counterpart of the Beach Offsite: a lodge by a river in a pine
forest, working in the day, a fire at night, a cabin to sleep in.

**Who needs it**: teams planning an offsite somewhere that is not a beach, the usual choice from autumn to spring.

**Rooms**

- **Lodge Hall**: a Fireplace on the back wall, two sofas on **Kilim Rugs** facing it, **Floor Lamps** at their ends,
  three Bookshelves, a **Chess Table**, a **Pet Bed** and windows on the forest.
- **Workshop Room**: a **Plan Board** of the offsite's goals, a **Whiteboard**, two **Easel Whiteboards**, a Long
  Table with **Table Lamps** and a **Timer**.
- **Dining Room**: two **Long Tables**, the kitchen set and a Coffee Machine.
- **Boot Room**, by the front door: Lockers, two Coat Racks and an Umbrella Stand.
- **Cabin 1** to **Cabin 3**, each its own small room along the path: a **Double Bed** with its headboard on the back
  wall, a sofa facing a Fireplace, a **Reading Nook** and a **Floor Lamp** ([Bed](../009-elements/bed.md)).

**Grounds**

- A **pine forest**: twelve pines and birches round the site.
- A **River** with a **Bridge** on the path to the cabins, and a **Pond**.
- A **Campfire** circle of Benches, two **Hammocks** between the pines, a **Signpost** ("Lodge", "Cabins", "Campfire").

**Lit by**: **Lanterns** at every door and the Bridge's ends, **Garden Torches** round the Campfire, **Bollard Lights**
along the cabin path.

**Signs**: a **Directory** inside the Lodge Hall's door, the Room Signs.

**Signature pieces**: the Lodge Hall's fire, the cabins' beds, the pine forest, the Campfire.

**Arrival**: the Lodge Hall, by the chess table, the fire and its sofas in view.

## Career Fair

Built last, once the six above land: it overlaps the Expo Hall and the Interview Suite.

**Story**: a careers day: employers at booths, students walking the hall, short interviews in pods.

**Who needs it**: university careers services and recruiters.

**Rooms**

- **Info Desk**, by the entrance: a Reception Desk, a **Directory** and a **Notice Board** of today's employers.
- **Booth Hall**: ten **Office Pods** as employer booths in rows, a **Poster** and **Balloons** beside each, two
  **Signposts** at the aisle junctions and a Large **Screen** on the back wall.
- **Interview Row**: four small rooms with a Meeting Table, a **Timer** and a **Whiteboard** each, every one with a
  Room Sign so a passer-by knocks.
- **Waiting Lounge**: two sofas on rugs, two **Floor Lamps**, a Coffee Machine, a Water Cooler and a **Clock**.

**Signature pieces**: the booths, the Interview Row, the Timers.

**Arrival**: the Booth Hall's first aisle, the Info Desk behind.

## Hospital

**Story**: a small hospital ward: in at the gate, up the garden walk to the front door, a word at the front desk, a
wait in Reception, then through to the ward where the nurses keep the station and the patients rest.

**Who needs it**: clinical teams (a ward's nurses and doctors, a clinic's staff) who meet for handover, ward rounds and
teaching, and the medical and nursing schools that train them; also any team that wants to role-play a patient's
journey. Its Patient Rooms hold the [care pieces](../009-elements/care-pieces.md) (a Hospital Bed with its Bedside
Cabinet, Privacy Curtain and Drip Stand) in the place they read at once.

**Why Venues**: a hospital is a building of rooms with beds to host people in, as the Hotel and Suites is, and it is
built as a Venue's site: every room closed with one Door, a Room Sign by it, the Directory at the gate in the plan's
bottom middle, the Avatar Pad up in the Reception. Office and Events already hold nine Spaces each, the most a
category shows.

**Rooms**

- **Reception**, in the middle of the bottom row, its front door on the plan's middle: a waiting area of six chairs in
  two rows (an aisle between) facing a **Screen** on the wall, a **Floor Lamp** and a **Fish Tank**; the front desk
  (a Reception Desk) facing the way in; a coffee point behind it (two **Kitchen Counters** along the back wall with
  the Coffee Machine on one; no Bar, whose shelves of bottles have no place in a hospital); a **Wheelchair** waiting by
  the way in; a **Water Cooler**, a **Vending Machine**, plants and a second **Floor Lamp**. Its back door, on the same line as the front,
  opens onto the Main Corridor.
- **Main Corridor**, the ward's spine across the building, every other room opening onto it: the **Nurses' Station**
  in its middle (a Reception Desk facing the way in, a Monitor **Screen** and a **Notice Board** of the ward's notes on
  the wall behind it), a **Clock**, a **Water Cooler**, three **Floor Lamps**, a **Wheelchair** parked against the wall
  and a plant at each end, every piece clear of every door.
- **Patient Room 1** to **Patient Room 4**, along the corridor's top side, each with a window in its outside wall: a
  **Hospital Bed** with its head on the back wall, a **Privacy Curtain** drawn along its left side, a **Drip Stand** at
  its head between them, a **Bedside Cabinet** at its right, a visitor's chair an aisle beyond it, a **Floor Lamp** on
  the side wall past the curtain's end, a **Washbasin**, a **Clock** and a plant.
- **Restrooms**, at the end of the patient row: two **Toilet Cubicles**, two **Washbasins** and a **Hand Dryer**.
- **Consultation Room**, left of the Reception: a doctor's **Desk** with a **Desk Lamp** and a Monitor **Screen** on
  the wall behind it, two chairs drawn up to its front, an examination couch (a Single **Bed** along the side wall), a
  **Washbasin**, a **Bookshelf**, a **Floor Lamp** and a plant; windows on two walls.
- **Staff Room**, right of the Reception: the kitchen along the back wall (a Fridge, two Kitchen Counters with the
  Coffee Machine and a Microwave on them, a Kitchen Sink), a **Sofa** on a rug with a **Floor Lamp**, the handover
  table (a Meeting Table, its seats its own) with a **Table Lamp**, **Lockers** and a **Notice Board**.

**Front garden**, below the building: **Grass**, the front walk from the gate to the front door, the **Directory** at
the gate, a **Fountain** with a **Bench** either side, a **Team Garden** with a Bench, a cherry, a maple, an oak and a
birch, and outdoor plants; lit by **Lanterns** either side of the front door and **Bollard Lights** down the walk.

**Notes it pins**: the Nurses' Station's Notice Board (the ward round, visiting hours) and the Staff Room's (handover,
take your break), two each (`template-notes.ts`).

**Signature pieces**: the Patient Rooms' beds, the Nurses' Station, the waiting area facing its Screen.

**Arrival**: the Reception, between the waiting area and the front desk, the Main Corridor's door and the Nurses'
Station ahead.

**Its own pieces**: the [care pieces](../009-elements/care-pieces.md) (2026-11-30), built for it: the Hospital Bed,
the Bedside Cabinet, the Privacy Curtain, the Drip Stand and the Wheelchair.

**No bar**: unlike every other site (Campus and Venues each promise a bar), the Hospital has none: its Reception has a
coffee point instead (the owner's note, 2026-11-30: a Bar's shelves of liquor bottles are wrong for a hospital).

**Not built, no piece for it yet**: an ambulance. No Elevator: the Hospital is one floor, and a lift with nowhere to
go is a lie.

## What each new template brings with it

- A `TemplateKind`, a `TEMPLATES` entry, a builder of its own (`template-builders-<name>.ts`), a category and its
  cross-listing, keywords, a family, its floor (`template-canvas-overrides.ts`) and, for a building, its floor names.
- A preview (`packages/template-previews`).
- An arrival row in [Avatar Pad](../009-elements/avatar-pad.md#where-a-spaces-pad-stands), a row in the catalogue
  plan ([Virtual Office and space templates](virtual-office-template.md#the-catalogue-plan)) and its notes, where it
  pins any.
- Every tab in `template3dFit`'s check.

## Share roles

As every template ([Virtual Office and space templates](virtual-office-template.md#share-roles)): an Editor creates
a document or tab from it; everyone walks, sits, talks and uses its pieces by each piece's own rules. A Participant
writes on the Whiteboards, plays the Chess Tables and sings at the Karaoke Mic; a Viewer walks the Space and reads its
boards. No template places a Bring Focus.

## Telemetry

Making one is `Template · Used · <Kind>`, as every template.

## Not in scope

- A seasonal look for the Celebration Hall (snow, a tree with decorations) or the Mountain Lodge (snow on the ground).
- A guided onboarding script (the Onboarding Centre's trail is Signposts and notes, not a tour).
- A booking flow for the Career Fair's interview rooms.
