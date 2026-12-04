# Sky, light and weather

Status: **in progress** (the owner, 2026-11-28: "build a batch of immersive and useful elements": time of day,
weather and window views). Part of [Real 3D](3d-engine.md); blueprint: [blueprints/sky-and-weather.md](blueprints/sky-and-weather.md).

A Space feels like a place you are in at a time of day: the light follows your clock from morning to night, lamps and
windows light up after dark, now and then it rains (or, in December, snows), and every window looks out on a view.
By default none of it is stored or sent: it comes from each viewer's clock, the tab's id and the board. An Editor can
hold a tab at one time of day or one weather in [Space Settings](../011-theme/space-settings.md) (the owner,
2026-11-30); each tab keeps its own.

## Time of day

- **The tab's setting first.** A tab whose Night & Day Cycle is off (`timeOfDay`, an hour) shows that hour to everyone,
  blended exactly as the clock's hour would be; the rest of this section is the cycle, the default.
- **Your own clock.** The light follows the viewer's local time, so a team spread over the world each sees its own
  hour: someone in Tokyo walks the office at night while their colleague in London has the afternoon sun. It is the
  viewer's view only, as the camera is.
- **Five looks**, blended smoothly between their hours, so the light never jumps:

  | Look           | Hours (local)  | Sun                                          | Sky light      | Floor             |
  | -------------- | -------------- | -------------------------------------------- | -------------- | ----------------- |
  | Night          | 21:00 to 05:00 | a weak cool moon, high front left            | cool blue, dim | a deep navy shade |
  | Morning        | 06:30          | soft gold, low from the left: long shadows   | pale and cool  | a faint rose wash |
  | Day            | 09:00 to 16:30 | today's warm sun, front left and high        | today's sky    | as drawn          |
  | Golden evening | 18:30          | warm amber, low from the right: long shadows | warm           | a faint gold wash |
  | Dusk           | 20:00          | a dim rose, very low from the right          | violet         | a navy shade      |

  Day is exactly the light the scene had before (3d-engine.md "The camera"), so a Space at midday looks as it always
  has. Between two looks each part (colours, strengths, the sun's direction) blends straight from one to the next.

- **The floor and the horizon.** The floor is the page's, not the scene's, so the shade is a see-through wash laid over
  the ground in the scene, under every model; on dark paper (the Midnight look) it is half as strong. The horizon's fog
  takes a tint of the sky (rose, gold, violet, navy).
- **Rooms are lit after dark** (the owner, 2026-11-28: "when it's night time inside rooms is very dark, they should be
  brighter due to office lighting"): inside a Room, a Corridor or an Office Pod the ceiling lights are on. No navy
  shade reaches in; the floor takes a faint warm white instead, with a soft pool of light under each ceiling light in
  a grid across the room (one about every 220 px). Everything inside, under the walls' top (furniture, people, the
  walls' inner faces), takes a warm white light on top of the sky's, so it reads clearly at night, about as bright as
  by day and warmer. Outdoors stays night, so from outside a building reads lit from within. The light grows with the
  night: a touch at golden evening, most of it at dusk, all of it at night. A roof stays dark.
- **After dark the lights come on**: from golden evening on, each Floor Lamp, Table Lamp, Desk Lamp and Street Lamp,
  and each [outdoor light](../009-elements/outdoor-lights.md) (Lamppost, Festoon Lights, Bollard Light, Lantern, Garden
  Torch), really lights (the owner, 2026-11-28: "things I place like lampshades barely emit any light"): its shade,
  globe, bulb or flame glows from within, a bright core and a soft warm halo shine round it, and a clearly visible warm
  pool of light falls on the floor, the ground or the desk under it, brightest at night. The light adds to what is
  under it (it brightens the floor rather than painting over it), strongest on the night ground outdoors and still
  clear on a lit room's floor; by day it is off. The Street Lamp is the measure for outdoor lights. A Lantern's candle
  and a Garden Torch's flame flicker, steady under reduced motion. A **fire lights the dark too** (the owner,
  2026-11-30: "Bonfire element seems to emit no light in the dark"): a Campfire glows from its flames with a warm
  halo and a wide pool on the ground round it, wider than a Garden Torch's, so the grass, the people sitting round it
  and the benches near it are lit within a few metres, fading with distance; a Fireplace's light falls on the floor
  in front of its hearth. Both flicker with their flames (steady under reduced motion) and, like every lamp, are off
  by day. Each Window's outside face glows warm, so a
  building at night shows its lit windows. Still no light is added to the scene: the glow is drawn, so a hundred lamps
  cost three draws.
- **Slow by nature**: the light is worked out again at most every 20 seconds, and never wakes the frame loop.
- **Always Daylight** (Settings > Appearance > Spaces, `alwaysDaylight`, off by default, synced with your
  preferences): keeps every Space in the Day look whatever the hour, a tab's fixed time of day too, for anyone who
  prefers it. Weather still comes and goes. Turning it on or off changes the light within a moment, with no reload.

## Weather

- **The tab's setting first.** A tab set to Clear, Cloudy, Rain or Snow in Space Settings (`weather`) shows that, at
  full strength, all the time, in any month; snow there needs no December. Automatic (no `weather`, the default) is the
  shared, occasional weather below. Reduced motion still shows none.
- **Shared and occasional.** Time is cut into three hour spells (by the world's clock, UTC, so everyone's spell starts
  together). Each tab's weather for a spell comes from its id and the spell alone: about 7 spells in 10 are clear, 2
  bring drifting cloud shadows and 1 brings rain. In December (UTC) rain falls as snow. Everyone in a Space sees the
  same weather at the same time, with nothing sent; two Spaces have their own.
- **It comes and goes gently**: weather fades in over the first 10 minutes of its spell and out over the last 10,
  unless the spell next to it has the same weather.
- **Cloud shadows**: soft shadows of clouds drift across the ground (a breeze of 14 canvas px a second), darkening it
  by at most a sixth. Rain and snow bring them too.
- **Rain**: thin slanting streaks fall round you, and small rings spread where drops land. Rain dims the sun and greys
  the sky a little. **Never inside**: no drop falls and no ring spreads inside a Room, a Corridor or an Office Pod (on a
  room with a roof, the roof keeps it off); it rains on the garden, the streets, the paths and the open floor.
- **Snow**: small white flakes drift down slowly, swaying, outdoors only as rain is. Snow does not settle.
- **Only round the view**: drops and flakes fall in a field about 5,400 canvas px across round the middle of the view
  (your character when walking), so their cost never grows with the board.
- **Reduced motion**: no weather at all, no rain, snow or drifting shadows; the light still follows the clock.

## Window views

- **Every Window looks out.** The inside face of a [Window](../009-elements/room-builder.md#window)'s pane (the side
  its light falls into the room) shows a view outside, so from inside a room its back wall's windows look out on a
  town or the country; the outside face is glass by day and glows warm after dark.
- **One view for the Space**, picked by its floor: a Space on Grass looks out on the **countryside** (rolling green
  hills, trees, a farmhouse), every other Space on a **city** skyline (towers in soft blues and greys). That is a
  window's **Auto** view; an Editor can pick another for one window in its settings
  ([Window](../009-elements/room-builder.md#window) "Its View"): the city, the countryside, the **sea** or the
  **mountains** whatever the floor, or **See Through**, which draws neither view nor glow there, only clear glass.
- **Alive and in the hour**: clouds drift slowly across its sky; the sky takes the time of day's colours (blue by day,
  gold in the evening, violet at dusk, navy with stars at night); after dark about a third of the city's windows and
  the farmhouse's windows light warm, as do a few boats on the sea and a cabin in the mountains.
- **One view for all**: each window shows the stretch of its view's panorama at its place along its wall, so windows
  side by side showing the same view continue one view. Every window's view and glow is one draw, whatever views they
  show (one shared texture holds every view).
- **A window goes with its wall**: when a wall in front is cut down out of the way (3d-view.md "Walls in front of you
  are cut away"), its windows' view and glow fade with it. Left standing, the warm glow of a front wall's window hung
  in the air over the floor behind it at night and painted over the rug there (the Cafe's, 2026-11-29).

## Share roles

Every role sees the time of day, the weather and the views. A tab's fixed time of day and weather are set by an Editor
in [Space Settings](../011-theme/space-settings.md#share-roles), stored on the tab and seen by everyone; a Participant
and a Viewer cannot change them. Left at their defaults they are each viewer's own view, nothing stored. A Window's View is stored on the window, and
only an Editor changes it (room-builder.md "Window"). Always
Daylight is each person's own preference. The [Street Lamp](../009-elements/office-amenities.md#lamps) is
placed, moved and deleted by an Editor as any piece, and so is each [outdoor light](../009-elements/outdoor-lights.md#share-roles);
a Participant and a Viewer see them light up and walk round them. The rooms' light is everyone's, from their own clock.

## Performance

- **Light**: a few colours and a direction set at most every 20 s; nothing per frame but one time check. The rooms'
  light is a few lines in the scene's one lit shader, read from three shared values: by day it skips at once; at night
  it checks each lit pixel against at most 32 rooms (the nearest to the view on a bigger board).
- **Flicker**: one time value a frame, only while a flickering light is on the board after dark; it rides the
  ambient pace like the weather, so in software WebGL a still scene sleeps through it.
- **Weather**: one uniform (the time) a frame for each layer drawn; the drops' places are rebuilt only when the view's
  middle moves into another 256 px cell or the rooms change. Rain is one draw for the streaks and one for the rings;
  snow one; cloud shadows one.
- **Never wakes the frame loop**: weather, window clouds and the light ride the scene's ambient pace (30 frames a
  second once calm, 3d-engine.md "Frame pacing"), as the cars and the grass do.
- Measured (unit-test CPU time, blueprint "Performance"): the light update, the drop field's rebuild and the night wash's
  rebuild each stay within their budgets.

## Out of scope

- Lightning, thunder, wind that bends trees, puddles, settled snow, seasons beyond December's snow.
- A real light per lamp (shadows cast by lamps), lights switched by hand, room lights switched off.
- Weather that follows the viewer's real local weather.
- A weather or time of day for the whole Space at once: each tab keeps its own (Copy to All Tabs sets them all).
- A per window choice of view, or a Space setting for it (the floor picks it).
