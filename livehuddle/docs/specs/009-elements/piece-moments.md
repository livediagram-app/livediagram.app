# Piece moments

Status: **approved** (owner, Work Tracker #600, 2026-11-07; **every time, on every still piece**, owner 2026-11-07;
**walk-up answers for six interactive pieces, still only you**, Work Tracker 626, 2026-11-14; **a press beside a
moment piece replays it, seats keep walking you to the seat**, Work Tracker 867, 2026-11-14).
Small surprises the still pieces of a Space play when your character walks right up to them: a tree you brush past
rocks and drops a few leaves, a pebble plops into a pond, a kettle puffs steam, the books on a shelf shuffle. They are
the [Office](office.md), [Social](social-pieces.md), [Amenities](office-amenities.md), [Venue](venue-pieces.md) and
[Team](team-pieces.md) pieces as they are, plus a moment each time you arrive; nothing about them is stored.

The owner's request (2026-11-07): "we have lots of delightful events that happen for many static elements, like trees
etc. at the moment they happen "Some of the time", I want them to happen every time. Also do a review of other
elements like these to make sure all the static non interactible elements do something when I am next to them".

## Why

A Space full of trees, shelves and kettles that never respond feels like a picture of a place. A real garden rustles
when you brush it, every time. A moment that answers every arrival makes the Space feel alive, rewards wandering and is
never one that "doesn't work", without asking anything of anyone or getting in the way of a meeting.

## Which pieces have a moment

Every piece you place is one of three:

- **Interactive**: it already does something when you click it or walk up to it (you sit, get a drink, travel, ring,
  play, read). It plays no moment: its own answer is the feedback. **Six are the exception** (Work Tracker 626):
  the Hammock, the Notice Board, the Clock, the Calendar Wall, the Suggestion Box and the Window answer a press
  (or, for the Clock and the Window, nothing at all) but did nothing when you walked up, so each now plays a **walk-up answer**, a
  moment like a still piece's, under the same rules.
  **Four more play one in 3D only** (the owner, 2026-11-28): the Jukebox, the Arcade Machine, the Coffee Machine and
  the Ping-Pong Table keep their own answer in 2D and, in the 3D scene, play a walk-up moment of their own
  ([3D engine](../008-canvas/3d-engine.md#moments)), reached and timed as any other. A press on them stays theirs.
- **Structural**: it is the building or the ground (a room, a wall, a floor, a rug). It plays no moment.
- **Static**: everything else, which just sits there. **Every static piece has a moment of its own.**

| Piece                                                                                                                                                                                    | Kind        | When you are next to it                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------- |
| Chair, Desk, Sofa, Meeting Table, Long Table, Bar Stool, Bench, Picnic Table, Bean Bag, Reading Nook, Office Pod, Nap Pod, Treadmill, Weight Bench, Phone Booth, Standing Desk, Hot Desk | Interactive | You sit or stand in it (and some set your status)                                                                         |
| Hammock                                                                                                                                                                                  | Interactive | You sit in it. **Walk-up: swaying**: the sling, its ropes and bars rock on the ropes away from you and settle             |
| Ping-Pong Table                                                                                                                                                                          | Interactive | You take an end and play                                                                                                  |
| Water Cooler, Coffee Machine, Drinks Cabinet, Drinks Fridge                                                                                                                              | Interactive | You get a drink, and the machine answers (bubbles, a drip)                                                                |
| Arcade Machine                                                                                                                                                                           | Interactive | Insert Coin shows                                                                                                         |
| Reception Desk                                                                                                                                                                           | Interactive | Welcome shows, and its bell rings on a press                                                                              |
| Pet Bed                                                                                                                                                                                  | Interactive | Its dog wanders the room and is patted                                                                                    |
| Jukebox                                                                                                                                                                                  | Interactive | Its music plays in its room; its button plays and stops it                                                                |
| Door                                                                                                                                                                                     | Interactive | It swings when you go through                                                                                             |
| Portal, Avatar Pad, Elevator, Stairs, Directory, Signpost                                                                                                                                | Interactive | You travel, or a press takes you                                                                                          |
| Notice Board                                                                                                                                                                             | Interactive | A press opens it. **Walk-up: a pin wobbles**: the top note on your side swings on its pin; on a bare board a pin wobbles  |
| Clock                                                                                                                                                                                    | Interactive | Scenery. **Walk-up: ticking on**: its minute hand ticks once round its face                                               |
| Calendar Wall                                                                                                                                                                            | Interactive | A press opens it. **Walk-up: the page lifts**: the bottom corner away from you curls up and falls back                    |
| Suggestion Box                                                                                                                                                                           | Interactive | A press opens it. **Walk-up: a note peeks**: the note in the slot rises and sinks back, and the lightbulb glows           |
| Screen, Room Sign, Timer, Stopwatch, Mode Button, Focus Button, Link Card, Video                                                                                                         | Interactive | A press uses it, or its face is live                                                                                      |
| Window                                                                                                                                                                                   | Interactive | It lets light in. **Walk-up: brightening**: the light on the floor brightens and fades back, and a glint crosses the pane |
| Room, Corridor, Stage, Rug, Grass, Garden Path, Garden Fence, Fence                                                                                                                      | Structural  | Nothing                                                                                                                   |
| Tree                                                                                                                                                                                     | Static      | **Brushed**: it rocks away from you and settles, and five leaves (one turned yellow) flutter down and fade                |
| Outdoor Plant                                                                                                                                                                            | Static      | **Rustled**: the bush shivers and a pink butterfly, then a little yellow one, flutter up and away                         |
| Plant                                                                                                                                                                                    | Static      | **Rustled**: the pot plant shivers and one leaf drifts down beside its pot                                                |
| Pond                                                                                                                                                                                     | Static      | **A pebble**: a pebble arcs in from your side, plops in with a few droplets, and two rings ripple out                     |
| Fountain                                                                                                                                                                                 | Static      | **A coin**: a coin flips up from your side and drops into the basin with a glint and a ring                               |
| Fireplace                                                                                                                                                                                | Static      | **Stoked**: the flames flare and settle, sparks rise in the firebox, the hearth's glow brightens                          |
| Campfire                                                                                                                                                                                 | Static      | **Stoked**: the flames flare and settle, sparks rise above the fire, the glow on the ground brightens                     |
| Vending Machine                                                                                                                                                                          | Static      | **A can drops**: a can tips off a shelf and drops to the pickup flap, and the display blinks                              |
| Bookshelf                                                                                                                                                                                | Static      | **Shuffled**: a wave runs along the middle and bottom shelves from your side, each book hopping and settling              |
| Bar                                                                                                                                                                                      | Static      | **Clink**: the three glasses on the bar hop in turn, each catching a glint of light                                       |
| Garden Umbrella                                                                                                                                                                          | Static      | **A breeze**: the canopy rocks away from you on its pole and its scalloped edge ripples                                   |
| Pool Table                                                                                                                                                                               | Static      | **A break**: the cue ball rolls into the rack, the balls jostle, and the cue ball draws back to its spot                  |
| Foosball Table                                                                                                                                                                           | Static      | **A goal**: the ball shoots into the goal away from you, the goal flashes, the figures jiggle, the ball is back at centre |
| Dartboard                                                                                                                                                                                | Static      | **Thunk**: a dart flies in from your side and lands near the bull, the board shudders, the dart fades                     |
| Printer                                                                                                                                                                                  | Static      | **A page**: a printed page slides out of the slot, the paper stack dips as it feeds, the light blinks                     |
| Copier                                                                                                                                                                                   | Static      | **A copy**: a light bar sweeps under the lid, the display blinks, and a copy slides onto the top tray                     |
| Lockers                                                                                                                                                                                  | Static      | **A note**: the bank rattles and a folded note slips out of the vent of the locker nearest you and flutters down          |
| Coat Rack                                                                                                                                                                                | Static      | **Swinging**: the coats and the scarf swing from their hooks away from you, and the hat hops                              |
| Umbrella Stand                                                                                                                                                                           | Static      | **Rattled**: the three umbrellas jiggle in turn in the stand, and a raindrop drips from it onto the floor                 |
| Floor Lamp                                                                                                                                                                               | Static      | **Flicker**: the shade and its pool of light flicker off and on twice, and the lamp rocks away from you                   |
| Table Lamp, Desk Lamp                                                                                                                                                                    | Static      | **Flicker**: the shade (the head) and its pool of light flicker off and on twice                                          |
| Kitchen Counter                                                                                                                                                                          | Static      | **Ajar**: the cupboard door nearest you swings open a little and shuts with a bounce                                      |
| Kitchen Sink                                                                                                                                                                             | Static      | **A drip**: the tap drips three drops into the sink, each with a ring, and the tea towel sways                            |
| Fridge                                                                                                                                                                                   | Static      | **A cold puff**: a puff of cold air spills from the door seal, and the notes on the door flutter                          |
| Microwave                                                                                                                                                                                | Static      | **Ding**: the window glows warm, the display blinks, and a little sparkle pings over its corner                           |
| Kettle                                                                                                                                                                                   | Static      | **Boiled**: three puffs of steam rise from the spout and the lid rattles                                                  |
| Toilet Cubicle                                                                                                                                                                           | Static      | **Flushed**: the cistern's button dips and the water in the bowl swirls in and settles                                    |
| Washbasin                                                                                                                                                                                | Static      | **A drip**: the tap drips into the basin with a ring, and a light sweeps across the mirror                                |
| Hand Dryer                                                                                                                                                                               | Static      | **Whoosh**: it hums, its light blinks, and three lines of warm air blow down from the nozzle                              |
| Car Park                                                                                                                                                                                 | Static      | **Unlocked**: the car nearest you flashes its headlights twice                                                            |
| Bike Rack                                                                                                                                                                                | Static      | **A spin**: the front wheel of the bike nearest you spins and slows, and its bell glints                                  |
| Swimming Pool                                                                                                                                                                            | Static      | **A duck**: a rubber duck bobs up in the water on your side, rides two ripples and dips away                              |
| Stage Curtains                                                                                                                                                                           | Static      | **Rustled**: the two drapes sway from the rail and their tassels swing                                                    |
| Podium                                                                                                                                                                                   | Static      | **Mic check**: the microphone bobs, sound rings out of it, and its red light blinks                                       |
| Team Photo Wall                                                                                                                                                                          | Static      | **Say cheese**: a camera flash goes off across the wall, with a glint on its plate                                        |
| Pillar                                                                                                                                                                                   | Static      | **Catching the light**: a soft band of light slides down its shaft                                                        |
| Column                                                                                                                                                                                   | Static      | **A sparrow**: a sparrow drops onto the capital, hops, and flies off away from you                                        |

Each moment is short (under three seconds), soft and drawn over the piece's own art. Nothing flashes hard, nothing
makes a sound, and the piece is back exactly as it was when the moment ends.

The side a moment plays from is yours: a tree, a coat rack or an umbrella's canopy rocks away from where you stand; a
pebble, a coin or a dart comes from your side; a wave of books starts at your end; the locker, cupboard, car or bike
that moves is the one nearest you; a sparrow flies off away from you; a hammock rocks away from you; the note and the
first clock to tick are on your side, and the calendar's page lifts at its far corner, clear of your character; a glint crosses a window's pane from your end.

**Turned pieces.** A moment's art sits on the front drawing (a fire's flames, a book on its shelf). A piece turned to
show its back or its side ([furniture-facing.md](furniture-facing.md)) plays a **nudge** instead: the whole drawing
gives a small bump and settles, as if you had brushed it, so it still answers. A Tree, an Outdoor Plant and a Plant
look the same from every side and play their own moment at every facing, and so do the Notice Board, the Clock
and the Calendar Wall, whose live faces show at every facing and play their walk-up answer there.

## When one plays

- **Walking right next to the piece**: your character's feet come within **24 px** of the piece's base (the strip
  from part way down its drawing to just below it; all round a pond, a campfire or a swimming pool, which you walk
  round). A piece on a wall (a Dartboard, a Hand Dryer, a Team Photo Wall, Stage Curtains) reaches **56 px** below
  it, to the floor in front of the wall, and one standing on a counter or a desk (a Microwave, a Kettle, a Table Lamp, a Desk Lamp) **96 px**, to the
  floor in front of the counter or desk. The Notice Board, the Clock and the Calendar Wall hang on a wall and reach **56 px**
  below, like the Dartboard. A Window reaches **56 px** into the room on its light's side, from the wall along its
  whole width and **24 px** past each end, whichever wall it is turned onto. The moment is decided on the step you
  arrive, never while you stand there.
- **Every time**: every arrival plays the piece's moment. Walk away and come back, and it plays again.
- **Not over itself**: a piece whose moment is still playing does not start it again. Step out and back in before it
  ends and nothing restarts; once it has ended, the next arrival plays.
- **Every piece you reach**: arriving at two pieces on one step (a coat rack beside an umbrella stand) plays both.
- **Only in Avatar mode**, walking. Out of it nothing plays. Walking up is the main interaction (a click on a piece
  you are not beside walks you to it, and arriving plays its moment); a press beside one replays it (below).

## A press beside it

A click on a moment piece **you already stand beside replays its moment** where you stand (owner, Work Tracker 867,
2026-11-14). Before, the click walked you to the spot you were already on, and nothing happened.

- **Which pieces**: the moment pieces whose click walks you to them: every static piece but the Podium, and the
  Window. Seats keep walking you to the seat, every time: the Hammock, and the Podium, whose click stands you at its
  speaker spot. The Notice Board, the Calendar Wall and the Suggestion Box keep their own press, which opens them. The
  Clock has none: a press beside it replays its walk-up answer.
- **Beside**: your feet within **48 px** of the piece's box, the reach a [Door](room-builder.md) swings at
  (`DOOR_REACH`), or anywhere walking up to it plays its moment (its reach above, so a Kettle on a counter answers from
  the floor in front of the counter and a Dartboard from the floor in front of its wall).
- **Farther away** the click walks you to it, as before, and arriving plays its moment. A click elsewhere, on the
  floor or on any other piece, does what it always did.
- **From your side**, as an arrival's: a tree rocks away from you, a pebble comes from your side.
- **Never over itself**: a press while the piece's moment still plays does nothing, and neither walks nor restarts it.
- **The press is the click's** whatever it shows: it never walks and never selects.

A press plays a moment for you alone and sends nothing, like any moment, so every role that walks gets it alike, and
under reduced motion the press does nothing visible: no moment and no walk.

## Who sees it

**Only you.** A moment plays on your screen alone; it is never sent to the room and never stored. Others see your
character walk up to the tree, not the leaves. Kept on 2026-11-14 (Work Tracker 626): a shared moment was weighed and
left out, and so was a short pause before a moment plays; "Every time" and "on the step you arrive" stand. Why: the moment is a small reward for your own walk, and sending one
would put a message on the room's presence fan-out for something that changes nothing about the Space. A shared
moment (one `piece-moment` presence op) is a follow-up if the owner wants it
([Future work](../005-project-roadmap/future-work.md)).

## Share roles

Everyone who walks gets moments, alike: an **Editor**, a **Participant** and a **Viewer**. A moment changes nothing in
the document and sends nothing, so there is nothing to gate.

## Reduced motion

Under reduced motion (the system setting or the app's preference) **no moment plays**: nothing moves, and nothing
stands in for it. The pieces' own resting loops already hold still there ([Social pieces](social-pieces.md)).

## Cost

- **Nothing runs while nobody is near.** Each moment is a one-shot CSS animation on transform and opacity, mounted
  only when it plays; there is no loop, no timer and no JavaScript per frame.
- **Per step**: the pieces with a moment are picked out of the board once per change of the elements, and each step of
  your feet checks only those, one box test each, with no allocation. A step that changes nothing re-renders nothing;
  a moment re-renders only the one piece it plays on.

## Not in scope

- Sound and shared moments: follow-ups ([Future work](../005-project-roadmap/future-work.md)).
- A pause at a piece before its moment plays: decided against (2026-11-14), so walking past plays it, every time.
- Moments for structural pieces, and for interactive pieces other than the six above: their own answer is the feedback.
- A moment in an export or a still image.
